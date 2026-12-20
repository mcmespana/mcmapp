import {
  MODEL_VIEWER_URL,
  buildMedalViewerHtml,
} from '@/components/medallas/medalViewerHtml';

describe('buildMedalViewerHtml', () => {
  const src = 'https://cdn.jsdelivr.net/gh/x/y@main/medallas-3d/a.glb';

  it('carga el visor con versión fijada y el modelo pedido', () => {
    const html = buildMedalViewerHtml({ src });
    expect(MODEL_VIEWER_URL).toMatch(/@google\/model-viewer@\d+\.\d+\.\d+\//);
    expect(html).toContain(`src="${MODEL_VIEWER_URL}"`);
    expect(html).toContain(`src="${src}"`);
  });

  it('avisa a la app tanto en nativo como en web', () => {
    const html = buildMedalViewerHtml({ src });
    expect(html).toContain('ReactNativeWebView.postMessage');
    expect(html).toContain('window.parent.postMessage');
    expect(html).toContain("send('loaded')");
    expect(html).toContain("send('error')");
  });

  it('entra girando por defecto y quieta si se pide', () => {
    expect(buildMedalViewerHtml({ src })).toContain('spin();');
    const still = buildMedalViewerHtml({ src, spinIn: false });
    expect(still).not.toContain('spin();');
    expect(still).toContain('camera-orbit="0deg');
  });

  it('una URL no puede romper el atributo ni meter etiquetas', () => {
    const html = buildMedalViewerHtml({
      src: 'https://x/a.glb"><script>alert(1)</script>',
    });
    expect(html).not.toContain('<script>alert(1)');
    expect(html).toContain('&quot;&gt;&lt;script&gt;');
  });
});
