import { useEffect, useMemo, useState } from 'react';
import { Moon, Pause, Play, Presentation, Sun, X, ZoomIn, ZoomOut } from 'lucide-react';
import SurfaceViewport, {
  type CameraPreset,
  type ColorMode,
} from './components/SurfaceViewport';
import { LOCALES, getInitialLocale, saveLocale, type LocaleCode } from './i18n';
import { compileExpression, type CompiledExpression, type ParamName } from './math/exprParser';
import { FUNCTION_PRESETS, type PresetId } from './math/presets';

const THEME_KEY = 'fismat_funcoes_theme_v1';

export default function App() {
  const [locale, setLocale] = useState<LocaleCode>(() => getInitialLocale());
  const dict = LOCALES[locale].dict;

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [presentMode, setPresentMode] = useState(false);
  const [presetId, setPresetId] = useState<PresetId | 'custom'>('gaussianWave');
  const [exprInput, setExprInput] = useState(FUNCTION_PRESETS[0].expr);
  const [formulaText, setFormulaText] = useState(FUNCTION_PRESETS[0].formulaDisplay);
  const [exprError, setExprError] = useState<string | null>(null);
  const [compiled, setCompiled] = useState<CompiledExpression>(() =>
    compileExpression(FUNCTION_PRESETS[0].expr)
  );

  const [params, setParams] = useState({ a: 1, b: 1, c: 1 });
  const [animTarget, setAnimTarget] = useState<ParamName>('a');
  const [animFrom, setAnimFrom] = useState(0.3);
  const [animTo, setAnimTo] = useState(2.0);
  const [animSpeed, setAnimSpeed] = useState(0.25);
  const [animating, setAnimating] = useState(false);

  const [domain, setDomain] = useState<[number, number, number, number]>(
    FUNCTION_PRESETS[0].domain
  );
  const [domainDraft, setDomainDraft] = useState<[string, string, string, string]>(
    FUNCTION_PRESETS[0].domain.map(String) as [string, string, string, string]
  );

  const [pointP, setPointP] = useState({ x: 0, y: 0 });
  const [verticalScale, setVerticalScale] = useState(1.0);
  const [colorMode, setColorMode] = useState<ColorMode>('height');
  const [layers, setLayers] = useState({
    solid: true,
    wireframe: true,
    axes: true,
    grid: true,
    contours: false,
  });

  const [activeCam, setActiveCam] = useState<CameraPreset>('perspective');
  const [cameraCommand, setCameraCommand] = useState<{
    preset: CameraPreset;
    seq: number;
  } | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && presentMode) setPresentMode(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presentMode]);

  // Parameter animation loop
  useEffect(() => {
    if (!animating || compiled.usedParams.length === 0) return;
    const target = compiled.usedParams.includes(animTarget)
      ? animTarget
      : compiled.usedParams[0];
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      const phase = 0.5 - 0.5 * Math.cos(elapsed * animSpeed * 2 * Math.PI);
      const val = animFrom + (animTo - animFrom) * phase;
      setParams((prev) => ({ ...prev, [target]: Number(val.toFixed(2)) }));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animating, animTarget, animFrom, animTo, animSpeed, compiled.usedParams]);

  const applyPreset = (id: PresetId) => {
    const p = FUNCTION_PRESETS.find((item) => item.id === id);
    if (!p) return;
    setAnimating(false);
    setPresetId(id);
    setExprInput(p.expr);
    setFormulaText(p.formulaDisplay);
    setExprError(null);
    setCompiled(compileExpression(p.expr));
    setDomain(p.domain);
    setDomainDraft(p.domain.map(String) as [string, string, string, string]);
    setPointP({
      x: Number(((p.domain[0] + p.domain[1]) * 0.5).toFixed(2)),
      y: Number(((p.domain[2] + p.domain[3]) * 0.5).toFixed(2)),
    });
    if (p.defaultParams) {
      setParams((prev) => ({ ...prev, ...p.defaultParams }));
    }
  };

  const applyCustomExpr = () => {
    try {
      const next = compileExpression(exprInput);
      setCompiled(next);
      setPresetId('custom');
      setFormulaText(`f(x, y) = ${exprInput.trim()}`);
      setExprError(null);
    } catch (err) {
      const msg = err instanceof Error && err.message === 'EMPTY' ? dict.errEmpty : dict.errUnexpected;
      setExprError(msg);
    }
  };

  const applyDomainDraft = () => {
    const nums = domainDraft.map((s) => Number(s));
    if (nums.some((n) => !Number.isFinite(n))) return;
    const clamp = (v: number) => Math.max(-50, Math.min(50, v));
    const xMin = clamp(nums[0]);
    const xMax = Math.max(xMin + 0.5, clamp(nums[1]));
    const yMin = clamp(nums[2]);
    const yMax = Math.max(yMin + 0.5, clamp(nums[3]));
    const next: [number, number, number, number] = [xMin, xMax, yMin, yMax];
    setDomain(next);
    setDomainDraft(next.map(String) as [string, string, string, string]);
    setPointP((p) => ({
      x: Math.max(xMin, Math.min(xMax, p.x)),
      y: Math.max(yMin, Math.min(yMax, p.y)),
    }));
  };

  const zoomDomain = (factor: number) => {
    const [xMin, xMax, yMin, yMax] = domain;
    const xMid = (xMin + xMax) * 0.5;
    const yMid = (yMin + yMax) * 0.5;
    const hx = Math.max(0.25, Math.min(50, (xMax - xMin) * 0.5 * factor));
    const hy = Math.max(0.25, Math.min(50, (yMax - yMin) * 0.5 * factor));
    const next: [number, number, number, number] = [
      Number((xMid - hx).toFixed(3)),
      Number((xMid + hx).toFixed(3)),
      Number((yMid - hy).toFixed(3)),
      Number((yMid + hy).toFixed(3)),
    ];
    setDomain(next);
    setDomainDraft(next.map(String) as [string, string, string, string]);
    setPointP((p) => ({
      x: Math.max(next[0], Math.min(next[1], p.x)),
      y: Math.max(next[2], Math.min(next[3], p.y)),
    }));
  };

  const pValue = useMemo(() => {
    return compiled.evaluate({
      x: pointP.x,
      y: pointP.y,
      a: params.a,
      b: params.b,
      c: params.c,
    });
  }, [compiled, pointP, params]);

  const sendCamera = (preset: CameraPreset) => {
    setActiveCam(preset === 'reset' ? 'perspective' : preset);
    setCameraCommand((prev) => ({ preset, seq: (prev?.seq ?? 0) + 1 }));
  };

  const activePresetDesc =
    presetId !== 'custom' ? dict.presets[presetId] : null;

  return (
    <div className="fv-shell">
      <header className="fv-topbar">
        <div className="fv-brand">
          <img src="/logo.png" alt="FisMat Visual" className="fv-brand-logo" />
          <span className="fv-brand-title">{dict.appTitle}</span>
          <span className="fv-brand-sub">| {dict.appSubtitle}</span>
        </div>

        <div className="fv-topbar-actions">
          <select
            className="fv-select-sm"
            aria-label={dict.language}
            value={locale}
            onChange={(e) => {
              const next = e.target.value as LocaleCode;
              setLocale(next);
              saveLocale(next);
            }}
          >
            {Object.entries(LOCALES).map(([code, info]) => (
              <option key={code} value={code}>
                {info.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="fv-btn"
            onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            title={theme === 'light' ? dict.themeDark : dict.themeLight}
          >
            {theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
          </button>

          <button
            type="button"
            className="fv-btn primary"
            onClick={() => setPresentMode((v) => !v)}
          >
            <Presentation size={13} /> {dict.present}
          </button>
        </div>
      </header>

      <div className="fv-workspace">
        <div className="fv-stage">
          <SurfaceViewport
            compiled={compiled}
            params={params}
            domain={domain}
            pointP={pointP}
            colorMode={colorMode}
            layers={layers}
            theme={theme}
            cameraCommand={cameraCommand}
            onSelectPoint={(x, y) =>
              setPointP({ x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) })
            }
            onScaleChange={setVerticalScale}
          />

          <div className="fv-cam-bar">
            {(['perspective', 'top', 'side', 'focusP', 'reset'] as CameraPreset[]).map((cam) => {
              const labelMap: Record<CameraPreset, string> = {
                perspective: dict.camPerspective,
                top: dict.camTop,
                side: dict.camSide,
                focusP: dict.camFocusP,
                reset: dict.camReset,
              };
              return (
                <button
                  key={cam}
                  type="button"
                  className={`fv-cam-btn ${activeCam === cam ? 'active' : ''}`}
                  onClick={() => sendCamera(cam)}
                >
                  {labelMap[cam]}
                </button>
              );
            })}
          </div>

          <div className="fv-scale-pill">
            {dict.verticalScale} ×{verticalScale.toFixed(2)}
          </div>

          {presentMode && (
            <>
              <div className="fv-present-card">
                <strong style={{ fontSize: 10, letterSpacing: '0.08em', color: 'var(--muted)' }}>
                  {dict.equationsOverlay.toUpperCase()}
                </strong>
                <div>{formulaText}</div>
                <div style={{ color: 'var(--muted)', fontSize: 11 }}>
                  P = ({pointP.x.toFixed(2)}, {pointP.y.toFixed(2)},{' '}
                  {Number.isFinite(pValue) ? pValue.toFixed(3) : dict.undefinedVal})
                </div>
              </div>
              <button
                type="button"
                className="fv-btn fv-present-exit"
                onClick={() => setPresentMode(false)}
              >
                <X size={13} /> {dict.exitPresent}
              </button>
            </>
          )}
        </div>

        {!presentMode && (
          <aside className="fv-sidebar">
            <p className="fv-intro">{dict.sidebarIntro}</p>
            <div className="fv-formula-box">{formulaText}</div>

            {/* ESCOLHER FUNÇÃO */}
            <section className="fv-sec">
              <div className="fv-sec-head">
                <span className="fv-sec-title">{dict.secChooseFunction}</span>
                {presetId === 'custom' && <span className="fv-badge">{dict.customBadge}</span>}
              </div>

              <div className="fv-presets-grid">
                {FUNCTION_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`fv-preset-btn ${presetId === p.id ? 'active' : ''}`}
                    onClick={() => applyPreset(p.id)}
                  >
                    {dict.presets[p.id].name}
                  </button>
                ))}
              </div>

              {activePresetDesc && (
                <div className="fv-preset-desc">
                  <div>{activePresetDesc.desc}</div>
                  <div style={{ marginTop: 4 }}>{activePresetDesc.detail}</div>
                </div>
              )}

              <label className="fv-field">
                <span>
                  {dict.customExprLabel} ({dict.customExprHint})
                </span>
                <input
                  type="text"
                  className={`fv-input ${exprError ? 'invalid' : ''}`}
                  value={exprInput}
                  onChange={(e) => setExprInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyCustomExpr();
                  }}
                />
              </label>
              {exprError && (
                <div role="alert" className="fv-err">
                  {exprError}
                </div>
              )}

              <details className="fv-details">
                <summary>{dict.syntaxTitle}</summary>
                <div className="fv-details-body">
                  <div>{dict.syntaxBodyVars}</div>
                  <div>{dict.syntaxBodyOps}</div>
                  <div>{dict.syntaxBodyFuncs}</div>
                  <div>{dict.syntaxBodyNote}</div>
                </div>
              </details>
            </section>

            {/* PARÂMETROS */}
            <section className="fv-sec">
              <span className="fv-sec-title">{dict.secParameters}</span>
              {compiled.usedParams.length === 0 ? (
                <p className="fv-preset-desc">{dict.paramsEmptyHint}</p>
              ) : (
                <>
                  {compiled.usedParams.map((pName) => (
                    <label key={pName} className="fv-slider-row">
                      <div className="fv-slider-head">
                        <span>{pName}</span>
                        <span>{params[pName].toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={-3}
                        max={3}
                        step={0.01}
                        value={params[pName]}
                        onChange={(e) =>
                          setParams((prev) => ({ ...prev, [pName]: Number(e.target.value) }))
                        }
                      />
                    </label>
                  ))}

                  <details className="fv-details">
                    <summary>{dict.animateParamTitle}</summary>
                    <div className="fv-details-body">
                      <div className="fv-radio-row">
                        <span>{dict.animateTarget}:</span>
                        {compiled.usedParams.map((pName) => (
                          <label key={pName} style={{ display: 'inline-flex', gap: 4 }}>
                            <input
                              type="radio"
                              name="animTarget"
                              checked={animTarget === pName}
                              onChange={() => setAnimTarget(pName)}
                            />
                            {pName}
                          </label>
                        ))}
                      </div>
                      <label className="fv-slider-row">
                        <div className="fv-slider-head">
                          <span>{dict.animateFrom}</span>
                          <span>{animFrom.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={-3}
                          max={3}
                          step={0.05}
                          value={animFrom}
                          onChange={(e) => setAnimFrom(Number(e.target.value))}
                        />
                      </label>
                      <label className="fv-slider-row">
                        <div className="fv-slider-head">
                          <span>{dict.animateTo}</span>
                          <span>{animTo.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={-3}
                          max={3}
                          step={0.05}
                          value={animTo}
                          onChange={(e) => setAnimTo(Number(e.target.value))}
                        />
                      </label>
                      <label className="fv-slider-row">
                        <div className="fv-slider-head">
                          <span>{dict.animateSpeed}</span>
                          <span>{animSpeed.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={0.05}
                          max={1}
                          step={0.05}
                          value={animSpeed}
                          onChange={(e) => setAnimSpeed(Number(e.target.value))}
                        />
                      </label>
                      <button
                        type="button"
                        className="fv-btn primary"
                        onClick={() => setAnimating((v) => !v)}
                      >
                        {animating ? <Pause size={12} /> : <Play size={12} />}
                        {animating ? dict.animateStop : `${dict.animateStart} ${animTarget}`}
                      </button>
                    </div>
                  </details>
                </>
              )}
            </section>

            {/* PONTO SELECIONADO P */}
            <section className="fv-sec">
              <div className="fv-sec-head">
                <span className="fv-sec-title">{dict.secSelectedPoint}</span>
                <span className="fv-preset-desc">{dict.clickSurfaceHint}</span>
              </div>

              <label className="fv-slider-row">
                <div className="fv-slider-head">
                  <span>x₀</span>
                  <span>{pointP.x.toFixed(3)}</span>
                </div>
                <input
                  type="range"
                  min={domain[0]}
                  max={domain[1]}
                  step={0.015}
                  value={pointP.x}
                  onChange={(e) =>
                    setPointP((p) => ({ ...p, x: Number(e.target.value) }))
                  }
                />
              </label>

              <label className="fv-slider-row">
                <div className="fv-slider-head">
                  <span>y₀</span>
                  <span>{pointP.y.toFixed(3)}</span>
                </div>
                <input
                  type="range"
                  min={domain[2]}
                  max={domain[3]}
                  step={0.015}
                  value={pointP.y}
                  onChange={(e) =>
                    setPointP((p) => ({ ...p, y: Number(e.target.value) }))
                  }
                />
              </label>

              <div className="fv-readout-grid">
                <div className="fv-readout-item">
                  <span>x</span>
                  <strong>{pointP.x.toFixed(3)}</strong>
                </div>
                <div className="fv-readout-item">
                  <span>y</span>
                  <strong>{pointP.y.toFixed(3)}</strong>
                </div>
                <div className="fv-readout-item">
                  <span>f(x, y)</span>
                  <strong>
                    {Number.isFinite(pValue) ? pValue.toFixed(4) : dict.undefinedVal}
                  </strong>
                </div>
                <div className="fv-readout-item">
                  <span>{dict.domainLabel}</span>
                  <strong>
                    [{domain[0]}, {domain[1]}]
                  </strong>
                </div>
              </div>
            </section>

            {/* DOMÍNIO */}
            <section className="fv-sec">
              <span className="fv-sec-title">{dict.secDomain}</span>
              <div className="fv-domain-grid">
                {(['x min', 'x max', 'y min', 'y max'] as const).map((lbl, idx) => (
                  <label key={lbl} className="fv-field">
                    <span>{lbl}</span>
                    <input
                      type="number"
                      step={0.5}
                      min={-50}
                      max={50}
                      className="fv-input"
                      value={domainDraft[idx]}
                      onChange={(e) => {
                        const next = [...domainDraft] as [string, string, string, string];
                        next[idx] = e.target.value;
                        setDomainDraft(next);
                      }}
                      onBlur={applyDomainDraft}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') applyDomainDraft();
                      }}
                    />
                  </label>
                ))}
              </div>
              <div className="fv-row-btns">
                <button type="button" className="fv-btn" onClick={() => zoomDomain(0.75)}>
                  <ZoomIn size={13} /> {dict.zoomIn}
                </button>
                <button type="button" className="fv-btn" onClick={() => zoomDomain(1.333)}>
                  <ZoomOut size={13} /> {dict.zoomOut}
                </button>
              </div>
            </section>

            {/* CAMADAS */}
            <section className="fv-sec">
              <span className="fv-sec-title">{dict.secLayers}</span>
              <div className="fv-radio-row">
                <label style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}>
                  <input
                    type="radio"
                    name="colorMode"
                    checked={colorMode === 'height'}
                    onChange={() => setColorMode('height')}
                  />
                  {dict.colorHeight}
                </label>
                <label style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}>
                  <input
                    type="radio"
                    name="colorMode"
                    checked={colorMode === 'jade'}
                    onChange={() => setColorMode('jade')}
                  />
                  {dict.colorJade}
                </label>
              </div>

              <div className="fv-check-list">
                {(
                  [
                    ['solid', dict.layerSolid],
                    ['wireframe', dict.layerWireframe],
                    ['axes', dict.layerAxes],
                    ['grid', dict.layerGrid],
                    ['contours', dict.layerContours],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="fv-check-item">
                    <input
                      type="checkbox"
                      checked={layers[key]}
                      onChange={(e) =>
                        setLayers((prev) => ({ ...prev, [key]: e.target.checked }))
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <details className="fv-details">
                <summary>{dict.howMadeTitle}</summary>
                <div className="fv-details-body">{dict.howMadeBody}</div>
              </details>
            </section>
          </aside>
        )}
      </div>
    </div>
  );
}
