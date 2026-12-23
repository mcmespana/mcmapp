/**
 * Vocabulario de la rueda de emociones de Contigo (después de rezar).
 *
 * Base: la rueda de Alma Serra (www.almaserra.com), en tres niveles —siete
 * familias, sus emociones y dos o tres matices de cada una—, con los retoques
 * que se decidieron el 2026-12-16 (ver docs/funcionalidades/RUEDA_EMOCIONES.md):
 *   · se añaden palabras propias de la oración: Consuelo (con «Cercanía de
 *     Dios»), en Calma, y Desolación, en Tristeza;
 *   · Agradecimiento deja de llevar Compasión/Autocompasión (pasan a
 *     Pacífico/a y Seguridad), «Provocación» ya no sale dos veces (en Poder es
 *     «Desafío»), y Abstinencia y Locura se llaman Evitación y Descontrol.
 *
 * Solo datos: los ids, la búsqueda y la compatibilidad con lo guardado viven
 * en `utils/emotionWheel.ts`. Los colores de cada familia, en
 * `components/contigo/theme.ts` (`PRAYER_EMOTIONS`).
 *
 * `def` es la frase corta que se ve al pulsar la «i»; `keys`, otras palabras
 * con las que encontrarla en el buscador (sin tildes no hace falta: se
 * normaliza al buscar). El ORDEN de las familias es el de la rueda, en el
 * sentido de las agujas del reloj.
 */

export type EmotionFamilyId =
  | 'fear'
  | 'surprise'
  | 'joy'
  | 'calm'
  | 'sadness'
  | 'disgust'
  | 'anger';

export interface WheelNode {
  word: string;
  def: string;
  keys: string;
  children?: WheelNode[];
}

export interface WheelFamily extends WheelNode {
  id: EmotionFamilyId;
  children: WheelNode[];
}

export const EMOTION_WHEEL: readonly WheelFamily[] = [
  {
    id: 'fear',
    word: 'Miedo',
    def: 'Algo te pone en alerta.',
    keys: 'temor asustado asustada miedoso',
    children: [
      {
        word: 'Humillación',
        def: 'Te han hecho sentir menos delante de otros.',
        keys: 'humillado humillada',
        children: [
          {
            word: 'Desprecio',
            def: 'Notas que te miran por encima del hombro.',
            keys: 'despreciado despreciada',
          },
          {
            word: 'Ridículo',
            def: 'Te sientes expuesto y fuera de lugar.',
            keys: 'hacer el ridiculo',
          },
        ],
      },
      {
        word: 'Rechazo',
        def: 'Sientes que no te quieren cerca.',
        keys: 'rechazado rechazada',
        children: [
          {
            word: 'Marginación',
            def: 'Te dejan a un lado, fuera del grupo.',
            keys: 'marginado excluido apartado',
          },
          {
            word: 'Alienación',
            def: 'Te sientes extraño, como si no encajaras en ningún sitio.',
            keys: 'alienado no encajo desconectado',
          },
        ],
      },
      {
        word: 'Sumisión',
        def: 'Cedes y te haces pequeño para no molestar.',
        keys: 'sumiso sumisa callarme',
        children: [
          {
            word: 'Inútil',
            def: 'Sientes que lo que haces no sirve de nada.',
            keys: 'no valgo inutilidad',
          },
          {
            word: 'Insignificante',
            def: 'Como si no contaras para nadie.',
            keys: 'invisible poca cosa',
          },
        ],
      },
      {
        word: 'Inseguridad',
        def: 'Dudas de ti y de lo que vales.',
        keys: 'inseguro insegura dudas',
        children: [
          {
            word: 'Insuficiente',
            def: 'Sientes que nunca llegas a lo que se espera de ti.',
            keys: 'no llego',
          },
          {
            word: 'Inferior',
            def: 'Te comparas y sales perdiendo.',
            keys: 'menos que inferioridad',
          },
        ],
      },
      {
        word: 'Ansiedad',
        def: 'Un nerviosismo que se adelanta a lo que puede pasar.',
        keys: 'ansioso ansiosa nervios nervioso nerviosa',
        children: [
          {
            word: 'Agobio',
            def: 'Todo se te junta y no llegas.',
            keys: 'agobiado agobiada estres estresado',
          },
          {
            word: 'Preocupación',
            def: 'Le das vueltas a algo una y otra vez.',
            keys: 'preocupado preocupada rayado rayada',
          },
        ],
      },
      {
        word: 'Susto',
        def: 'Un sobresalto que te pilla desprevenido.',
        keys: 'asustado asustada',
        children: [
          {
            word: 'Terror',
            def: 'Un miedo intenso que te paraliza.',
            keys: 'aterrado panico',
          },
          {
            word: 'Espanto',
            def: 'Algo te sobrecoge y te asusta mucho.',
            keys: 'espantado',
          },
        ],
      },
      {
        word: 'Envidia',
        def: 'Te duele lo que otro tiene y tú no.',
        keys: 'envidioso envidiosa',
        children: [
          {
            word: 'Recelo',
            def: 'Desconfías de alguien y te pones en guardia.',
            keys: 'receloso desconfiar',
          },
          {
            word: 'Comparación',
            def: 'Te mides con los demás sin parar.',
            keys: 'compararme comparar',
          },
        ],
      },
    ],
  },
  {
    id: 'surprise',
    word: 'Sorpresa',
    def: 'Algo inesperado te descoloca.',
    keys: 'sorpresa',
    children: [
      {
        word: 'Sorprendido/a',
        def: 'Algo inesperado te ha pillado.',
        keys: 'sorprendido sorprendida',
        children: [
          {
            word: 'Conmoción',
            def: 'Algo te sacude por dentro.',
            keys: 'conmovido impactado shock',
          },
          {
            word: 'Alucinar',
            def: 'No te lo puedes creer.',
            keys: 'alucinado flipar flipando',
          },
        ],
      },
      {
        word: 'Confusión',
        def: 'Ideas y sentimientos mezclados, sin claridad.',
        keys: 'confundido confundida lio liado',
        children: [
          {
            word: 'Desilusión',
            def: 'Lo que esperabas no era como lo imaginabas.',
            keys: 'desilusionado desilusionada',
          },
          {
            word: 'Perplejidad',
            def: 'Te quedas sin saber qué pensar.',
            keys: 'perplejo descolocado',
          },
        ],
      },
      {
        word: 'Asombro',
        def: 'Lo inesperado te deja con la boca abierta.',
        keys: 'asombrado maravilla maravillado',
        children: [
          {
            word: 'Estupefacción',
            def: 'Te quedas de piedra, sin palabras.',
            keys: 'estupefacto sin palabras',
          },
          {
            word: 'Impresión',
            def: 'Algo te marca y se te queda grabado.',
            keys: 'impresionado impresionada',
          },
        ],
      },
      {
        word: 'Entusiasmo',
        def: 'Algo nuevo te enciende las ganas.',
        keys: 'entusiasmado ganas motivado',
        children: [
          {
            word: 'Entusiasta',
            def: 'Te lanzas con energía y alegría.',
            keys: 'animado',
          },
          {
            word: 'Enérgico/a',
            def: 'Te sientes con fuerza para todo.',
            keys: 'energico energica energia',
          },
        ],
      },
    ],
  },
  {
    id: 'joy',
    word: 'Alegría',
    def: 'Algo dentro se ensancha.',
    keys: 'alegre contento contenta feliz',
    children: [
      {
        word: 'Optimismo',
        def: 'Ves el lado bueno de las cosas.',
        keys: 'optimista positivo contento',
        children: [
          {
            word: 'Bromista',
            def: 'Te salen las bromas y todo te hace gracia.',
            keys: 'bromas risa reir',
          },
          {
            word: 'Juguetón/a',
            def: 'Tienes ganas de jugar y de pasarlo bien.',
            keys: 'jugueton juguetona divertido diversion',
          },
        ],
      },
      {
        word: 'Poder',
        def: 'Te sientes capaz de lograr lo que te propones.',
        keys: 'capaz fuerza',
        children: [
          {
            word: 'Desafío',
            def: 'Te apetece ponerte a prueba e ir un paso más allá.',
            keys: 'desafio reto retar',
          },
          {
            word: 'Valentía',
            def: 'Te atreves aunque dé miedo.',
            keys: 'valiente coraje',
          },
        ],
      },
      {
        word: 'Orgullo',
        def: 'Reconoces con alegría algo bueno tuyo o de los tuyos.',
        keys: 'orgulloso orgullosa',
        children: [
          {
            word: 'Presuntuoso/a',
            def: 'Te sientes por encima, quizá un poco de más.',
            keys: 'presumido creido',
          },
          {
            word: 'Importante',
            def: 'Sientes que cuentas y que lo tuyo vale.',
            keys: 'valorado valorada',
          },
        ],
      },
      {
        word: 'Creatividad',
        def: 'Te brotan ideas y ganas de crear.',
        keys: 'creativo creativa',
        children: [
          {
            word: 'Inspiración',
            def: 'Algo te ilumina y te mueve a hacer.',
            keys: 'inspirado inspirada',
          },
          {
            word: 'Ingenio',
            def: 'Encuentras salidas nuevas, con chispa.',
            keys: 'ingenioso ocurrente',
          },
        ],
      },
      {
        word: 'Ilusión',
        def: 'Ganas de lo que viene: te brillan los ojos.',
        keys: 'ilusionado ilusionada',
        children: [
          {
            word: 'Esperanza',
            def: 'Confías en que lo bueno todavía puede llegar.',
            keys: 'esperanzado esperanzada',
          },
          {
            word: 'Expectación',
            def: 'Esperas algo con muchas ganas.',
            keys: 'expectante deseando',
          },
        ],
      },
      {
        word: 'Interés',
        def: 'Algo te atrae y quieres saber más.',
        keys: 'interesado interesada',
        children: [
          {
            word: 'Entretenimiento',
            def: 'Lo estás pasando bien con lo que haces.',
            keys: 'entretenido pasarlo bien',
          },
          {
            word: 'Curiosidad',
            def: 'Ganas de descubrir y de preguntar.',
            keys: 'curioso curiosa',
          },
        ],
      },
      {
        word: 'Euforia',
        def: 'Una alegría desbordada, a tope.',
        keys: 'euforico euforica subidon',
        children: [
          {
            word: 'Liberación',
            def: 'Te quitas un peso y te sientes libre.',
            keys: 'liberado libre alivio',
          },
          {
            word: 'Exaltación',
            def: 'La alegría te sale por todos lados.',
            keys: 'exaltado exaltada',
          },
        ],
      },
    ],
  },
  {
    id: 'calm',
    word: 'Calma',
    def: 'Todo se aquieta.',
    keys: 'calmado calmada sosiego',
    children: [
      {
        word: 'Concentración',
        def: 'Estás centrado en lo que tienes delante.',
        keys: 'concentrado centrado',
        children: [
          {
            word: 'Contemplación',
            def: 'Miras sin prisa y dejas que te hable.',
            keys: 'contemplar mirar',
          },
          {
            word: 'Atención plena',
            def: 'Estás aquí y ahora, del todo.',
            keys: 'presente presencia mindfulness',
          },
        ],
      },
      {
        word: 'Tranquilidad',
        def: 'Sin prisa y sin urgencias.',
        keys: 'tranquilo tranquila calma',
        children: [
          {
            word: 'Relajación',
            def: 'El cuerpo se suelta y descansa.',
            keys: 'relajado relajada descanso',
          },
          {
            word: 'Serenidad',
            def: 'Calma de fondo, aunque fuera haya ruido.',
            keys: 'sereno serena',
          },
        ],
      },
      {
        word: 'Seguridad',
        def: 'Te sientes firme y a salvo.',
        keys: 'seguro segura confianza confiado',
        children: [
          {
            word: 'Aceptación',
            def: 'Acoges lo que hay, sin pelearte con ello.',
            keys: 'aceptar acoger acogido',
          },
          {
            word: 'Respeto',
            def: 'Valoras al otro y te sientes valorado.',
            keys: 'respetado respetada',
          },
          {
            word: 'Autocompasión',
            def: 'Te tratas con la ternura con que tratarías a otro.',
            keys: 'perdonarme cuidarme',
          },
        ],
      },
      {
        word: 'Agradecimiento',
        def: 'Reconoces lo recibido y te salen las gracias.',
        keys: 'agradecido agradecida gratitud gracias agradecer',
        children: [
          {
            word: 'Bendecido/a',
            def: 'Sientes que te han regalado mucho.',
            keys: 'bendecido bendecida bendicion regalo',
          },
          {
            word: 'Reconocimiento',
            def: 'Ves lo bueno que otros han hecho por ti.',
            keys: 'reconocer valorar',
          },
        ],
      },
      {
        word: 'Plenitud',
        def: 'En este momento no te falta nada.',
        keys: 'pleno plena lleno',
        children: [
          {
            word: 'Satisfacción',
            def: 'Estás a gusto con lo que has vivido.',
            keys: 'satisfecho contento contenta a gusto',
          },
          {
            word: 'Placidez',
            def: 'Una calma agradable y suave.',
            keys: 'placido placida',
          },
        ],
      },
      {
        word: 'Pacífico/a',
        def: 'Llevas paz y la contagias.',
        keys: 'pacifico pacifica',
        children: [
          {
            word: 'Dulzura',
            def: 'Te sale tratarlo todo con suavidad.',
            keys: 'dulce ternura tierno',
          },
          {
            word: 'Comprensión',
            def: 'Entiendes al otro desde dentro.',
            keys: 'comprensivo entender',
          },
          {
            word: 'Compasión',
            def: 'El dolor de otro te toca y quieres ayudar.',
            keys: 'compasivo misericordia empatia',
          },
        ],
      },
      {
        word: 'Conexión',
        def: 'Te sientes unido a Dios, a los demás y a la vida.',
        keys: 'conectado unido cercania cerca',
        children: [
          {
            word: 'Armonía',
            def: 'Todo encaja y está en su sitio.',
            keys: 'armonioso',
          },
          {
            word: 'Fluir',
            def: 'Las cosas salen solas, sin esfuerzo.',
            keys: 'fluyendo',
          },
        ],
      },
      {
        word: 'Paz interior',
        def: 'Por dentro todo está en calma.',
        keys: 'paz',
        children: [
          {
            word: 'Equilibrio',
            def: 'Te sientes centrado, sin irte a los extremos.',
            keys: 'equilibrado equilibrada',
          },
          {
            word: 'Dicha',
            def: 'Una felicidad sencilla y honda.',
            keys: 'feliz felicidad gozo',
          },
        ],
      },
      {
        word: 'Consuelo',
        def: 'Algo te reconforta por dentro y te devuelve la paz.',
        keys: 'consolado consolada consolacion reconfortado',
        children: [
          {
            word: 'Cercanía de Dios',
            def: 'Notas a Dios cerca, contigo.',
            keys: 'dios cerca presencia acompañado acompañada',
          },
          {
            word: 'Alivio',
            def: 'Se te quita un peso de encima.',
            keys: 'aliviado aliviada descanso',
          },
        ],
      },
    ],
  },
  {
    id: 'sadness',
    word: 'Tristeza',
    def: 'Algo pesa por dentro.',
    keys: 'triste',
    children: [
      {
        word: 'Apatía',
        def: 'Te da igual; casi no sientes nada.',
        keys: 'apatico apatica pasotismo',
        children: [
          {
            word: 'Indiferente',
            def: 'Nada te mueve ni te importa.',
            keys: 'indiferencia',
          },
          {
            word: 'Aburrimiento',
            def: 'Nada te despierta interés.',
            keys: 'aburrido aburrida',
          },
        ],
      },
      {
        word: 'Pena',
        def: 'Dolor por algo que se ha perdido o no ha ido bien.',
        keys: 'apenado apenada triste',
        children: [
          {
            word: 'Abatimiento',
            def: 'Te sientes hundido, sin fuerzas.',
            keys: 'abatido hundido',
          },
          {
            word: 'Desamparo',
            def: 'Te sientes solo y sin protección.',
            keys: 'desamparado solo sola soledad',
          },
        ],
      },
      {
        word: 'Decaimiento',
        def: 'Te faltan fuerzas y ganas.',
        keys: 'decaido desanimo desanimado bajon',
        children: [
          {
            word: 'Vacío',
            def: 'Un hueco dentro, como si nada te llenara.',
            keys: 'vacio vacia',
          },
          {
            word: 'Melancolía',
            def: 'Una tristeza suave por lo que ya pasó.',
            keys: 'melancolico nostalgia echar de menos',
          },
        ],
      },
      {
        word: 'Desesperación',
        def: 'Sientes que no hay salida.',
        keys: 'desesperado desesperada',
        children: [
          {
            word: 'Vulnerable',
            def: 'Te sientes frágil, sin defensas.',
            keys: 'fragil vulnerabilidad',
          },
          {
            word: 'Desvalido/a',
            def: 'Sientes que no puedes valerte por ti mismo.',
            keys: 'desvalido desvalida indefenso',
          },
        ],
      },
      {
        word: 'Abandono',
        def: 'Sientes que te han dejado solo.',
        keys: 'abandonado abandonada',
        children: [
          {
            word: 'Victimizado/a',
            def: 'Sientes que todo te pasa a ti.',
            keys: 'victima victimizado',
          },
          {
            word: 'Ignorado/a',
            def: 'Como si no existieras para los demás.',
            keys: 'ignorado ignorada invisible',
          },
        ],
      },
      {
        word: 'Culpable',
        def: 'Sientes que has fallado a alguien o a ti.',
        keys: 'culpa remordimiento',
        children: [
          {
            word: 'Vergüenza',
            def: 'Te gustaría esconderte de la mirada de los demás.',
            keys: 'avergonzado avergonzada corte',
          },
          {
            word: 'Arrepentimiento',
            def: 'Te duele lo que hiciste y quieres repararlo.',
            keys: 'arrepentido arrepentida perdon',
          },
        ],
      },
      {
        word: 'Desolación',
        def: 'Todo se ve oscuro y cuesta rezar.',
        keys: 'desolado desolada oscuridad',
        children: [
          {
            word: 'Sequedad',
            def: 'Rezas y no sientes nada; cuesta seguir.',
            keys: 'aridez seco desierto',
          },
          {
            word: 'Lejanía de Dios',
            def: 'Dios parece lejos o callado.',
            keys: 'dios lejos silencio ausencia',
          },
        ],
      },
    ],
  },
  {
    id: 'disgust',
    word: 'Asco',
    def: 'Algo no va contigo.',
    keys: 'asqueado asqueada',
    children: [
      {
        word: 'Evitación',
        def: 'Te apartas de algo que no te hace bien.',
        keys: 'evitar apartarme alejarme abstinencia',
        children: [
          {
            word: 'Vacilante',
            def: 'Dudas entre acercarte o alejarte.',
            keys: 'dudar indeciso',
          },
          {
            word: 'Aversión',
            def: 'Algo te echa para atrás.',
            keys: 'rechazo',
          },
        ],
      },
      {
        word: 'Horrible',
        def: 'Algo te parece feo de verdad.',
        keys: 'horror horroroso',
        children: [
          {
            word: 'Odioso/a',
            def: 'Algo o alguien te resulta insoportable.',
            keys: 'odioso odiosa insoportable',
          },
          {
            word: 'Asco',
            def: 'Algo te repele de verdad.',
            keys: 'asqueado asqueada',
          },
        ],
      },
      {
        word: 'Decepción',
        def: 'Esperabas otra cosa y no ha llegado.',
        keys: 'decepcionado decepcionada chasco',
        children: [
          {
            word: 'Engañado/a',
            def: 'Sientes que te han tomado el pelo.',
            keys: 'enganado enganada mentira',
          },
          {
            word: 'Repugnante',
            def: 'Algo te provoca un rechazo profundo.',
            keys: 'repugnancia',
          },
        ],
      },
      {
        word: 'Disconforme',
        def: 'No estás de acuerdo con lo que pasa.',
        keys: 'desacuerdo',
        children: [
          {
            word: 'Reacio/a',
            def: 'Te resistes a algo; no te sale.',
            keys: 'reacio reacia resistencia',
          },
          {
            word: 'Moralista',
            def: 'Te pones a juzgar lo que está bien y lo que no.',
            keys: 'juzgar juicio',
          },
        ],
      },
    ],
  },
  {
    id: 'anger',
    word: 'Ira',
    def: 'Algo te remueve y quema.',
    keys: 'enfado enfadado enfadada cabreo',
    children: [
      {
        word: 'Crítico/a',
        def: 'Todo te chirría y le ves pegas a todo.',
        keys: 'critico critica',
        children: [
          {
            word: 'Sarcasmo',
            def: 'Te sale una ironía que hiere.',
            keys: 'ironia sarcastico',
          },
          {
            word: 'Escepticismo',
            def: 'No te crees nada de lo que te dicen.',
            keys: 'esceptico esceptica',
          },
        ],
      },
      {
        word: 'Distante',
        def: 'Te alejas y pones una barrera.',
        keys: 'distancia frialdad frio fria',
        children: [
          {
            word: 'Desconfianza',
            def: 'No te fías.',
            keys: 'desconfiado desconfiada',
          },
          {
            word: 'Suspicacia',
            def: 'Ves segundas intenciones en todo.',
            keys: 'suspicaz',
          },
        ],
      },
      {
        word: 'Frustración',
        def: 'No sale lo que esperabas, por más que lo intentas.',
        keys: 'frustrado frustrada',
        children: [
          {
            word: 'Irritación',
            def: 'Todo te molesta; estás a flor de piel.',
            keys: 'irritado molesto molesta molestia',
          },
          {
            word: 'Impaciencia',
            def: 'Quieres que las cosas vayan más rápido.',
            keys: 'impaciente prisa',
          },
        ],
      },
      {
        word: 'Agresividad',
        def: 'Te dan ganas de atacar.',
        keys: 'agresivo agresiva',
        children: [
          {
            word: 'Hostil',
            def: 'Te pones a la contra de todo.',
            keys: 'hostilidad',
          },
          {
            word: 'Provocación',
            def: 'Te han buscado y te han encontrado.',
            keys: 'provocado provocada',
          },
        ],
      },
      {
        word: 'Descontrol',
        def: 'El enfado te saca de ti.',
        keys: 'fuera de mi descontrolado descontrolada locura',
        children: [
          {
            word: 'Furia',
            def: 'Un enfado que explota.',
            keys: 'furioso furiosa',
          },
          {
            word: 'Rabia',
            def: 'Un enfado fuerte que cuesta contener.',
            keys: 'cabreo cabreado cabreada enfado enfadado enfadada',
          },
        ],
      },
      {
        word: 'Odio',
        def: 'Le deseas el mal a alguien.',
        keys: 'odiar',
        children: [
          {
            word: 'Resentimiento',
            def: 'Una herida antigua que sigue escociendo.',
            keys: 'rencor resentido',
          },
          {
            word: 'Traición',
            def: 'Alguien en quien confiabas te ha fallado.',
            keys: 'traicionado traicionada',
          },
        ],
      },
      {
        word: 'Amenazado/a',
        def: 'Sientes que algo o alguien va contra ti.',
        keys: 'amenaza amenazado amenazada',
        children: [
          {
            word: 'Atascado/a',
            def: 'No avanzas y te desespera.',
            keys: 'atascado bloqueado estancado',
          },
          {
            word: 'Celos',
            def: 'Miedo a perder a alguien que quieres.',
            keys: 'celoso celosa',
          },
        ],
      },
      {
        word: 'Herido/a',
        def: 'Alguien te ha hecho daño.',
        keys: 'dolido dolida herido herida',
        children: [
          {
            word: 'Destrozo',
            def: 'Te sientes roto por dentro.',
            keys: 'destrozado destrozada roto',
          },
          {
            word: 'Devastación',
            def: 'Algo te ha dejado sin nada en pie.',
            keys: 'devastado devastada',
          },
        ],
      },
    ],
  },
];
