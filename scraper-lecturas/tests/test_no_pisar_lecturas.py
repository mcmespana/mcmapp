"""
Lo que el scraper deja cada noche en Firebase, de punta a punta y con la base
de datos en memoria: una fuente que falla o llega a medias no puede llevarse
por delante las lecturas buenas que ya había, y la limpieza borra solo lo
viejo. Si esto se rompe, alguien abre Contigo y no encuentra el evangelio.

Ojo: el workflow del scraper pasa estos tests ANTES de scrapear, así que uno en
rojo deja sin lecturas nuevas. Nada de red, esperas ni fechas reales aquí.
"""

from datetime import datetime
from pathlib import Path

import pytest
import requests
import responses

import firebase.client as client
import main
import utils.date_utils as date_utils
from scrapers.base import BaseScraper, EvangelioData
from scrapers.dominicos import DominicosScraper
from scrapers.vatican_news import VaticanNewsScraper
from scrapers.vida_nueva import VidaNuevaScraper

FIXTURES = Path(__file__).parent / "fixtures"
HOY = "2026-03-21"  # la fecha de la página guardada de Vida Nueva
MANANA = "2026-03-22"
RAIZ = "seccion_oracion/lecturas"


class FakeDB:
    """`firebase_admin.db` en memoria: lo justo que usa `firebase/client.py`."""

    def __init__(self):
        self.root = {}
        self.fallos = {}  # trozo de ruta → cuántas escrituras fallan
        self.sin_lectura = False

    def reference(self, path):
        return _Ref(self, path)

    def get(self, path):
        node = self.root
        for key in path.split("/"):
            if not isinstance(node, dict) or key not in node:
                return None
            node = node[key]
        return node

    def update(self, path, values):
        node = self.root
        for key in path.split("/"):
            node = node.setdefault(key, {})
        node.update(values)

    def dia(self, fecha):
        return self.get(f"{RAIZ}/{fecha}")

    def fechas(self):
        return sorted(self.get(RAIZ) or {})


class _Ref:
    def __init__(self, fake, path):
        self.fake, self.path = fake, path

    def get(self):
        if self.fake.sin_lectura:
            raise ConnectionError("sin red")
        return self.fake.get(self.path)

    def update(self, values):
        for trozo, quedan in self.fake.fallos.items():
            if trozo in self.path and quedan > 0:
                self.fake.fallos[trozo] -= 1
                raise ConnectionError("se ha cortado")
        self.fake.update(self.path, values)

    def delete(self):
        padre, _, clave = self.path.rpartition("/")
        (self.fake.get(padre) or {}).pop(clave, None)


@pytest.fixture
def db(monkeypatch):
    fake = FakeDB()
    monkeypatch.setattr(client, "db", fake)
    monkeypatch.setattr(client, "_get_app", lambda: None)

    # El listado rápido va por REST: que use siempre la lectura completa.
    def sin_rest(*_args, **_kwargs):
        raise ConnectionError("sin REST en los tests")

    monkeypatch.setattr(client.firebase_admin, "get_app", sin_rest)
    monkeypatch.setattr("time.sleep", lambda _s: None)
    monkeypatch.setattr(date_utils, "today_madrid_iso", lambda: HOY)
    monkeypatch.delenv("GITHUB_STEP_SUMMARY", raising=False)
    return fake


@pytest.fixture
def web():
    """Cualquier petición no declarada falla como si no hubiera red."""
    with responses.RequestsMock(assert_all_requests_are_fired=False) as r:
        yield r


def fixture(nombre):
    return (FIXTURES / nombre).read_text(encoding="utf-8")


def evangelio_que_lee_la_app(dia):
    """La regla de la app (`gospelFromNode`): el texto de la fuente activa."""
    node = dia["evangelio"]
    return node.get(f"{node['activoTexto']}EvangelioTexto")


def dominicos_guardado(texto="Texto de Dominicos"):
    return {
        "evangelio": {
            "activoTexto": "dominicos",
            "dominicosCita": "Juan 7,40-53",
            "dominicosEvangelioTexto": texto,
            "dominicosLastUpdated": "2026-03-01T00:00:00Z",
        },
        "lectura1": {"activo": "dominicos", "dominicosTexto": "Primera"},
        "salmo": {"activo": "dominicos", "dominicosTexto": "Salmo"},
    }


def usar(monkeypatch, *scrapers):
    monkeypatch.setattr(main, "build_scrapers", lambda **_kw: list(scrapers))


# ---------------------------------------------------------------------------
# No pisar lo bueno
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "respuesta",
    [
        {"status": 403},
        {"status": 500},
        {"body": "<html><body>En mantenimiento</body></html>"},
        {"body": requests.ConnectionError("sin red")},
    ],
    ids=["403", "500", "pagina-sin-evangelio", "sin-red"],
)
def test_vida_nueva_caida_deja_lo_de_dominicos(db, web, monkeypatch, respuesta):
    db.update(f"{RAIZ}/{HOY}", dominicos_guardado())
    web.get(VidaNuevaScraper.SOURCE_URL, **respuesta)
    usar(monkeypatch, VidaNuevaScraper())
    assert main.run(HOY) != 0
    assert db.dia(HOY) == dominicos_guardado()
    assert db.fechas() == [HOY]


def test_vida_nueva_sin_comentario_no_toca_nada(db, web, monkeypatch):
    html = fixture("vida_nueva.html")
    corte = html.index("Comentario</strong>")
    web.get(VidaNuevaScraper.SOURCE_URL, body=html[:corte])
    db.update(f"{RAIZ}/{HOY}", dominicos_guardado())
    usar(monkeypatch, VidaNuevaScraper())
    main.run(HOY)
    assert db.dia(HOY) == dominicos_guardado()


def test_hoy_manda_vida_nueva_y_se_conservan_lecturas_y_salmo(db, web, monkeypatch):
    db.update(f"{RAIZ}/{HOY}", dominicos_guardado())
    web.get(VidaNuevaScraper.SOURCE_URL, body=fixture("vida_nueva.html"))
    usar(monkeypatch, VidaNuevaScraper())
    assert main.run(HOY) == 0
    dia = db.dia(HOY)
    assert dia["evangelio"]["activoTexto"] == "vidaNueva"
    assert len(evangelio_que_lee_la_app(dia)) > 100
    assert dia["evangelio"]["vidaNuevaComentario"]
    assert dia["evangelio"]["dominicosEvangelioTexto"] == "Texto de Dominicos"
    assert dia["lectura1"] == dominicos_guardado()["lectura1"]
    assert dia["salmo"] == dominicos_guardado()["salmo"]


def test_el_comentario_del_vaticano_no_quita_el_evangelio(db, web, monkeypatch):
    db.update(f"{RAIZ}/{MANANA}", dominicos_guardado())
    web.get(
        "https://www.vaticannews.va/es/evangelio-de-hoy/2026/03/22.html",
        body=fixture("vatican_news.html"),
    )
    usar(monkeypatch, VaticanNewsScraper(fechas=[MANANA]))
    assert main.run(HOY) == 0
    dia = db.dia(MANANA)
    assert dia["evangelio"]["vaticanNewsComentario"]
    assert dia["evangelio"]["activoComentario"] == "vaticanNews"
    assert evangelio_que_lee_la_app(dia) == "Texto de Dominicos"


def test_dominicos_sin_texto_no_pisa_el_que_habia(db, web, monkeypatch):
    # Rehacer un día ya guardado (backfill) con la web a medias.
    db.update(f"{RAIZ}/{HOY}", dominicos_guardado())
    vacia = "<main><h2>Evangelio del día</h2><h3>Juan 7,40-53</h3></main>"
    web.get(DominicosScraper._weekday_url(HOY), body=vacia)
    web.get(DominicosScraper._sunday_url(HOY), body=vacia)
    usar(monkeypatch, DominicosScraper([HOY], skip_existing=False))
    assert main.run(HOY) != 0
    assert db.dia(HOY) == dominicos_guardado()


def test_entre_semana_no_se_inventa_una_segunda_lectura(db, web, monkeypatch):
    web.get(
        DominicosScraper._weekday_url(HOY), body=fixture("dominicos_weekday.html")
    )
    usar(monkeypatch, DominicosScraper([HOY]))
    assert main.run(HOY) == 0
    dia = db.dia(HOY)
    assert evangelio_que_lee_la_app(dia)
    assert dia["lectura1"]["dominicosTexto"]
    assert dia["salmo"]["dominicosTexto"]
    assert "lectura2" not in dia


# ---------------------------------------------------------------------------
# Un día que falla no arrastra al resto
# ---------------------------------------------------------------------------


def test_dominicos_un_dia_caido_no_frena_los_demas(db, web, monkeypatch):
    fechas = ["2026-04-20", "2026-04-21", "2026-04-26"]
    web.get(
        DominicosScraper._weekday_url(fechas[0]), body=fixture("dominicos_weekday.html")
    )
    web.get(DominicosScraper._weekday_url(fechas[1]), status=500)
    # El domingo la dirección de diario contesta 200, pero sin lecturas.
    web.get(DominicosScraper._weekday_url(fechas[2]), body="<main><p>Hola</p></main>")
    web.get(
        DominicosScraper._sunday_url(fechas[2]), body=fixture("dominicos_sunday.html")
    )
    usar(monkeypatch, DominicosScraper(fechas))
    main.run(HOY)
    assert db.fechas() == [fechas[0], fechas[2]]
    assert db.dia(fechas[2])["lectura2"]["dominicosTexto"]


def test_dominicos_no_vuelve_a_pedir_lo_que_ya_tiene(db, web, monkeypatch):
    db.update(f"{RAIZ}/{HOY}", dominicos_guardado())
    web.get(
        DominicosScraper._weekday_url(MANANA), body=fixture("dominicos_weekday.html")
    )
    usar(monkeypatch, DominicosScraper([HOY, MANANA]))
    assert main.run(HOY) == 0
    assert [c.request.url for c in web.calls] == [DominicosScraper._weekday_url(MANANA)]
    assert db.dia(HOY) == dominicos_guardado()


class _Fijo(BaseScraper):
    """Una fuente que da un evangelio para cada fecha."""

    SOURCE_KEY = "fija"
    REQUIRED_FIELDS = ("evangelio_texto",)
    WRITES_NODES = frozenset({"evangelio"})

    def __init__(self, *fechas):
        self.fechas = fechas

    def fetch(self):
        return [
            EvangelioData(url="u", fecha=f, evangelio_texto=f"Texto {f}")
            for f in self.fechas
        ]


class _Rota(_Fijo):
    def fetch(self):
        raise RuntimeError("la web ha cambiado")


def test_un_corte_pasajero_de_firebase_se_reintenta(db, monkeypatch):
    db.fallos[HOY] = 2
    usar(monkeypatch, _Fijo(HOY))
    assert main.run(HOY) == 0
    assert evangelio_que_lee_la_app(db.dia(HOY)) == f"Texto {HOY}"


def test_un_dia_que_no_se_puede_guardar_no_frena_el_siguiente(db, monkeypatch):
    db.fallos[HOY] = 99
    usar(monkeypatch, _Fijo(HOY, MANANA))
    assert main.run(HOY) == 1  # y el run lo dice
    assert db.fechas() == [MANANA]


def test_una_fuente_rota_no_frena_a_las_siguientes(db, monkeypatch):
    usar(monkeypatch, _Rota(HOY), _Fijo(HOY))
    assert main.run(HOY) == 1
    assert evangelio_que_lee_la_app(db.dia(HOY)) == f"Texto {HOY}"


def test_si_fallan_todas_se_avisa_y_no_se_toca_nada(db, monkeypatch):
    db.update(f"{RAIZ}/{HOY}", dominicos_guardado())
    usar(monkeypatch, _Rota(HOY), _Rota(HOY))
    assert main.run(HOY) == 2
    assert db.dia(HOY) == dominicos_guardado()


# ---------------------------------------------------------------------------
# Limpieza y ensayo
# ---------------------------------------------------------------------------


def test_la_limpieza_borra_solo_lo_de_hace_mas_de_30_dias(db):
    for clave in ["2025-12-31", "2026-02-18", "2026-02-19", HOY, "2026-04-20", "notas"]:
        db.update(f"{RAIZ}/{clave}", {"x": 1})
    assert main.run(HOY, cleanup_only=True) == 0
    assert db.fechas() == ["2026-02-19", HOY, "2026-04-20", "notas"]


def test_si_no_se_pueden_listar_las_fechas_no_se_borra_nada(db):
    db.update(f"{RAIZ}/2025-12-31", {"x": 1})
    db.sin_lectura = True
    assert main.run(HOY, cleanup_only=True) == 0
    assert db.fechas() == ["2025-12-31"]


def test_el_ensayo_no_escribe_ni_borra(db, monkeypatch):
    db.update(f"{RAIZ}/2025-12-31", {"x": 1})
    usar(monkeypatch, _Fijo(HOY))
    assert main.run(HOY, dry_run=True) == 0
    assert db.fechas() == ["2025-12-31"]


def test_el_orden_deja_a_vida_nueva_la_ultima_palabra_sobre_hoy(db):
    normal = main.build_scrapers(backfill_dominicos=False, target_date=HOY)
    assert [s.SOURCE_KEY for s in normal] == ["dominicos", "vaticanNews", "vidaNueva"]


# ---------------------------------------------------------------------------
# Qué día es
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("utc", "esperado"),
    [
        ("2026-07-10T22:30:00+00:00", "2026-07-11"),  # verano: ya es mañana
        ("2026-07-10T21:59:00+00:00", "2026-07-10"),
        ("2026-01-10T23:10:00+00:00", "2026-01-11"),  # invierno
        ("2026-01-10T22:30:00+00:00", "2026-01-10"),
    ],
)
def test_hoy_es_el_de_madrid_tambien_con_el_cambio_de_hora(monkeypatch, utc, esperado):
    instante = datetime.fromisoformat(utc)

    class Reloj(datetime):
        @classmethod
        def now(cls, tz=None):
            return instante.astimezone(tz)

    monkeypatch.setattr(date_utils, "datetime", Reloj)
    assert date_utils.today_madrid_iso() == esperado
