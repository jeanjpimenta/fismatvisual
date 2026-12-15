import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CompiledExpression } from '../math/exprParser';

export type CameraPreset = 'perspective' | 'top' | 'side' | 'focusP' | 'reset';
export type ColorMode = 'height' | 'jade';

export interface SurfaceViewportProps {
  compiled: CompiledExpression;
  params: { a: number; b: number; c: number };
  domain: [number, number, number, number];
  pointP: { x: number; y: number };
  colorMode: ColorMode;
  layers: {
    solid: boolean;
    wireframe: boolean;
    axes: boolean;
    grid: boolean;
    contours: boolean;
  };
  theme: 'light' | 'dark';
  cameraCommand: { preset: CameraPreset; seq: number } | null;
  onSelectPoint: (x: number, y: number) => void;
  onScaleChange: (scale: number) => void;
}

function heightToColor(t: number, theme: 'light' | 'dark'): THREE.Color {
  // Perceptual gradient: deep indigo -> cobalt -> teal -> warm amber-gold
  const stops =
    theme === 'light'
      ? [
          new THREE.Color('#312e81'),
          new THREE.Color('#0284c7'),
          new THREE.Color('#0d9488'),
          new THREE.Color('#d97706'),
        ]
      : [
          new THREE.Color('#3730a3'),
          new THREE.Color('#0ea5e9'),
          new THREE.Color('#14b8a6'),
          new THREE.Color('#fbbf24'),
        ];
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  return stops[idx].clone().lerp(stops[idx + 1], frac);
}

export default function SurfaceViewport({
  compiled,
  params,
  domain,
  pointP,
  colorMode,
  layers,
  theme,
  cameraCommand,
  onSelectPoint,
  onScaleChange,
}: SurfaceViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const surfaceGroupRef = useRef<THREE.Group | null>(null);
  const surfaceMeshRef = useRef<THREE.Mesh | null>(null);
  const markerGroupRef = useRef<THREE.Group | null>(null);

  const transformRef = useRef({
    xMin: -2.5,
    xMax: 2.5,
    yMin: -2.5,
    yMax: 2.5,
    xyScale: 1,
    zScale: 1,
    zCenter: 0,
    zBase: -1.5,
  });

  const onSelectPointRef = useRef(onSelectPoint);
  onSelectPointRef.current = onSelectPoint;

  // Initialize Three.js scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.05,
      200
    );
    camera.up.set(0, 0, 1);
    camera.position.set(5.6, -5.6, 4.4);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0, 0);
    controlsRef.current = controls;

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.72);
    scene.add(ambient);
    const dir1 = new THREE.DirectionalLight(0xffffff, 0.85);
    dir1.position.set(5, -6, 9);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0x93c5fd, 0.35);
    dir2.position.set(-6, 5, -3);
    scene.add(dir2);

    const surfaceGroup = new THREE.Group();
    scene.add(surfaceGroup);
    surfaceGroupRef.current = surfaceGroup;

    const markerGroup = new THREE.Group();
    scene.add(markerGroup);
    markerGroupRef.current = markerGroup;

    // Pointer click vs drag raycasting onto surface
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos.x = e.clientX;
      pointerDownPos.y = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 5) return;
      const mesh = surfaceMeshRef.current;
      if (!mesh) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObject(mesh, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        const tr = transformRef.current;
        const xMid = (tr.xMin + tr.xMax) * 0.5;
        const yMid = (tr.yMin + tr.yMax) * 0.5;
        const mathX = xMid + pt.x / tr.xyScale;
        const mathY = yMid + pt.y / tr.xyScale;
        onSelectPointRef.current(
          Math.max(tr.xMin, Math.min(tr.xMax, mathX)),
          Math.max(tr.yMin, Math.min(tr.yMax, mathY))
        );
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObs = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Update background on theme change
  useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.background = new THREE.Color(theme === 'light' ? '#EAE6DD' : '#080B12');
  }, [theme]);

  // Rebuild surface, wireframe, axes, grid, contours
  useEffect(() => {
    const group = surfaceGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children.pop()!;
      group.remove(child);
      if ((child as THREE.Mesh).geometry) (child as THREE.Mesh).geometry.dispose();
    }

    const [xMin, xMax, yMin, yMax] = domain;
    const xSpan = Math.max(0.01, xMax - xMin);
    const ySpan = Math.max(0.01, yMax - yMin);
    const maxSpan = Math.max(xSpan, ySpan);
    const xyScale = 5.0 / maxSpan;
    const xMid = (xMin + xMax) * 0.5;
    const yMid = (yMin + yMax) * 0.5;

    const N = 84;
    const zGrid: number[][] = [];
    let zMin = Infinity;
    let zMax = -Infinity;

    for (let iy = 0; iy <= N; iy++) {
      const row: number[] = [];
      const y = yMin + (iy / N) * ySpan;
      for (let ix = 0; ix <= N; ix++) {
        const x = xMin + (ix / N) * xSpan;
        const z = compiled.evaluate({ x, y, a: params.a, b: params.b, c: params.c });
        row.push(z);
        if (Number.isFinite(z)) {
          if (z < zMin) zMin = z;
          if (z > zMax) zMax = z;
        }
      }
      zGrid.push(row);
    }

    if (!Number.isFinite(zMin) || !Number.isFinite(zMax)) {
      zMin = -1;
      zMax = 1;
    }
    const zRange = Math.max(0.001, zMax - zMin);
    const targetHeight = 2.6;
    const zScale = Math.min(3.5, Math.max(0.25, targetHeight / zRange));
    const zCenter = (zMin + zMax) * 0.5;
    const zBase = (zMin - zCenter) * zScale - 0.55;

    transformRef.current = { xMin, xMax, yMin, yMax, xyScale, zScale, zCenter, zBase };
    onScaleChange(Number((zScale / xyScale).toFixed(2)));

    // Build indexed surface geometry skipping non-finite vertices
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const vertIndex: number[][] = [];
    const jadeColor = new THREE.Color(theme === 'light' ? '#0d9488' : '#14b8a6');

    for (let iy = 0; iy <= N; iy++) {
      const idxRow: number[] = [];
      const y = yMin + (iy / N) * ySpan;
      const py = (y - yMid) * xyScale;
      for (let ix = 0; ix <= N; ix++) {
        const x = xMin + (ix / N) * xSpan;
        const px = (x - xMid) * xyScale;
        const z = zGrid[iy][ix];
        if (!Number.isFinite(z)) {
          idxRow.push(-1);
          continue;
        }
        const pz = (z - zCenter) * zScale;
        const idx = positions.length / 3;
        positions.push(px, py, pz);
        const c =
          colorMode === 'height'
            ? heightToColor((z - zMin) / zRange, theme)
            : jadeColor;
        colors.push(c.r, c.g, c.b);
        idxRow.push(idx);
      }
      vertIndex.push(idxRow);
    }

    for (let iy = 0; iy < N; iy++) {
      for (let ix = 0; ix < N; ix++) {
        const a = vertIndex[iy][ix];
        const b = vertIndex[iy][ix + 1];
        const c = vertIndex[iy + 1][ix];
        const d = vertIndex[iy + 1][ix + 1];
        if (a >= 0 && b >= 0 && c >= 0) indices.push(a, b, c);
        if (b >= 0 && d >= 0 && c >= 0) indices.push(b, d, c);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const solidMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const solidMesh = new THREE.Mesh(geom, solidMat);
    solidMesh.visible = layers.solid;
    group.add(solidMesh);
    surfaceMeshRef.current = solidMesh;

    if (layers.wireframe) {
      const wireMat = new THREE.MeshBasicMaterial({
        color: theme === 'light' ? 0x1e242e : 0xe2e8f0,
        wireframe: true,
        transparent: true,
        opacity: theme === 'light' ? 0.14 : 0.16,
      });
      const wireMesh = new THREE.Mesh(geom, wireMat);
      group.add(wireMesh);
    }

    // xy-plane grid
    if (layers.grid) {
      const gridColor1 = theme === 'light' ? 0x94a3b8 : 0x334155;
      const gridColor2 = theme === 'light' ? 0xcbd5e1 : 0x1e293b;
      const grid = new THREE.GridHelper(5.4, 12, gridColor1, gridColor2);
      grid.rotation.x = Math.PI / 2;
      grid.position.z = zBase;
      group.add(grid);
    }

    // Axes
    if (layers.axes) {
      const makeAxis = (from: THREE.Vector3, to: THREE.Vector3, hex: number) => {
        const g = new THREE.BufferGeometry().setFromPoints([from, to]);
        const m = new THREE.LineBasicMaterial({ color: hex });
        return new THREE.Line(g, m);
      };
      group.add(makeAxis(new THREE.Vector3(-2.8, 0, zBase), new THREE.Vector3(2.8, 0, zBase), 0xd97706));
      group.add(makeAxis(new THREE.Vector3(0, -2.8, zBase), new THREE.Vector3(0, 2.8, zBase), 0x0d9488));
      group.add(makeAxis(new THREE.Vector3(0, 0, zBase), new THREE.Vector3(0, 0, 2.0), 0x0284c7));
    }

    // Contour lines (Marching Squares)
    if (layers.contours) {
      const contourPtsSurface: number[] = [];
      const contourPtsPlane: number[] = [];
      const levels = 10;

      const interp = (p1: number, p2: number, v1: number, v2: number, lv: number) => {
        const d = v2 - v1;
        if (Math.abs(d) < 1e-9) return (p1 + p2) * 0.5;
        return p1 + ((lv - v1) / d) * (p2 - p1);
      };

      for (let l = 1; l < levels; l++) {
        const lv = zMin + (l / levels) * zRange;
        const lvZ = (lv - zCenter) * zScale + 0.012;
        for (let iy = 0; iy < N; iy++) {
          const y0 = (yMin + (iy / N) * ySpan - yMid) * xyScale;
          const y1 = (yMin + ((iy + 1) / N) * ySpan - yMid) * xyScale;
          for (let ix = 0; ix < N; ix++) {
            const z00 = zGrid[iy][ix];
            const z10 = zGrid[iy][ix + 1];
            const z01 = zGrid[iy + 1][ix];
            const z11 = zGrid[iy + 1][ix + 1];
            if (!Number.isFinite(z00) || !Number.isFinite(z10) || !Number.isFinite(z01) || !Number.isFinite(z11)) {
              continue;
            }
            const x0 = (xMin + (ix / N) * xSpan - xMid) * xyScale;
            const x1 = (xMin + ((ix + 1) / N) * xSpan - xMid) * xyScale;
            const crossings: Array<[number, number]> = [];
            if ((z00 < lv) !== (z10 < lv)) crossings.push([interp(x0, x1, z00, z10, lv), y0]);
            if ((z10 < lv) !== (z11 < lv)) crossings.push([x1, interp(y0, y1, z10, z11, lv)]);
            if ((z11 < lv) !== (z01 < lv)) crossings.push([interp(x1, x0, z11, z01, lv), y1]);
            if ((z01 < lv) !== (z00 < lv)) crossings.push([x0, interp(y1, y0, z01, z00, lv)]);

            if (crossings.length >= 2) {
              contourPtsSurface.push(
                crossings[0][0], crossings[0][1], lvZ,
                crossings[1][0], crossings[1][1], lvZ
              );
              contourPtsPlane.push(
                crossings[0][0], crossings[0][1], zBase + 0.005,
                crossings[1][0], crossings[1][1], zBase + 0.005
              );
            }
          }
        }
      }

      if (contourPtsSurface.length > 0) {
        const gSurf = new THREE.BufferGeometry();
        gSurf.setAttribute('position', new THREE.Float32BufferAttribute(contourPtsSurface, 3));
        const mSurf = new THREE.LineBasicMaterial({
          color: theme === 'light' ? 0x1e242e : 0xf8fafc,
          transparent: true,
          opacity: 0.55,
        });
        group.add(new THREE.LineSegments(gSurf, mSurf));

        const gPlane = new THREE.BufferGeometry();
        gPlane.setAttribute('position', new THREE.Float32BufferAttribute(contourPtsPlane, 3));
        const mPlane = new THREE.LineBasicMaterial({
          color: theme === 'light' ? 0x3730a3 : 0x38bdf8,
          transparent: true,
          opacity: 0.45,
        });
        group.add(new THREE.LineSegments(gPlane, mPlane));
      }
    }
  }, [compiled, params.a, params.b, params.c, domain, colorMode, layers, theme]);

  // Update Point P marker
  useEffect(() => {
    const mGroup = markerGroupRef.current;
    if (!mGroup) return;
    while (mGroup.children.length > 0) {
      const ch = mGroup.children.pop()!;
      mGroup.remove(ch);
      if ((ch as THREE.Mesh).geometry) (ch as THREE.Mesh).geometry.dispose();
    }

    const tr = transformRef.current;
    const zVal = compiled.evaluate({
      x: pointP.x,
      y: pointP.y,
      a: params.a,
      b: params.b,
      c: params.c,
    });
    if (!Number.isFinite(zVal)) return;

    const xMid = (tr.xMin + tr.xMax) * 0.5;
    const yMid = (tr.yMin + tr.yMax) * 0.5;
    const px = (pointP.x - xMid) * tr.xyScale;
    const py = (pointP.y - yMid) * tr.xyScale;
    const pz = (zVal - tr.zCenter) * tr.zScale;

    const sphereGeo = new THREE.SphereGeometry(0.095, 24, 24);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    sphere.position.set(px, py, pz);
    mGroup.add(sphere);

    // Projection dot on xy-plane + vertical drop-line
    const dotGeo = new THREE.SphereGeometry(0.055, 16, 16);
    const dot = new THREE.Mesh(dotGeo, sphereMat);
    dot.position.set(px, py, tr.zBase);
    mGroup.add(dot);

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(px, py, tr.zBase),
      new THREE.Vector3(px, py, pz),
    ]);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.7,
    });
    mGroup.add(new THREE.Line(lineGeo, lineMat));
  }, [compiled, params.a, params.b, params.c, domain, pointP]);

  // Handle Camera Presets
  useEffect(() => {
    if (!cameraCommand || !cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    const tr = transformRef.current;

    switch (cameraCommand.preset) {
      case 'perspective':
      case 'reset':
        ctrl.target.set(0, 0, 0);
        cam.position.set(5.6, -5.6, 4.4);
        break;
      case 'top':
        ctrl.target.set(0, 0, 0);
        cam.position.set(0, -0.01, 8.2);
        break;
      case 'side':
        ctrl.target.set(0, 0, 0);
        cam.position.set(0, -8.2, 0.4);
        break;
      case 'focusP': {
        const zVal = compiled.evaluate({
          x: pointP.x,
          y: pointP.y,
          a: params.a,
          b: params.b,
          c: params.c,
        });
        const xMid = (tr.xMin + tr.xMax) * 0.5;
        const yMid = (tr.yMin + tr.yMax) * 0.5;
        const px = (pointP.x - xMid) * tr.xyScale;
        const py = (pointP.y - yMid) * tr.xyScale;
        const pz = Number.isFinite(zVal) ? (zVal - tr.zCenter) * tr.zScale : 0;
        ctrl.target.set(px, py, pz);
        cam.position.set(px + 2.8, py - 2.8, pz + 2.2);
        break;
      }
    }
    ctrl.update();
  }, [cameraCommand]);

  return <div ref={containerRef} className="fv-canvas-wrap" />;
}
