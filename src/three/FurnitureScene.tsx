import React, {
  useMemo,
  useRef,
  useEffect,
  useState,
  forwardRef,
  useImperativeHandle,
} from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, ContactShadows } from '@react-three/drei';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { FurnitureConfig, MaterialOption, PatternOption } from '../types/woodcraft';
import { computeFurnitureLayout, DoorSpec, DrawerSpec } from './furnitureGeometry';
import { getProceduralSurfaceTextures } from './proceduralTextures';

export type CameraPreset = 'perspective' | 'front' | 'side' | 'top' | 'interior' | 'reset';

export interface FurnitureSceneHandle {
  captureSnapshot: () => string;
  setCameraPreset: (preset: CameraPreset) => void;
}

interface FurnitureSceneProps {
  config: FurnitureConfig;
  materials: MaterialOption[];
  patterns: PatternOption[];
  className?: string;
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function StudioEnvironmentSetup() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const rt = pmrem.fromScene(room, 0.04);
    scene.environment = rt.texture;
    room.dispose();
    pmrem.dispose();
    return () => {
      rt.dispose();
      scene.environment = null;
    };
  }, [gl, scene]);
  return null;
}

function CameraController({
  preset,
  presetTrigger,
  boundsHeight,
  boundsWidth,
  boundsDepth,
  isSoftwareGl,
}: {
  preset: CameraPreset;
  presetTrigger: number;
  boundsHeight: number;
  boundsWidth: number;
  boundsDepth: number;
  isSoftwareGl: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const transitioningRef = useRef(false);

  const maxSpan = Math.max(boundsWidth, boundsHeight, boundsDepth, 1.2);
  const centerY = boundsHeight * 0.48;

  useEffect(() => {
    transitioningRef.current = true;
  }, [preset, presetTrigger]);

  useFrame((_, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl || !transitioningRef.current) return;

    const dist = maxSpan * 1.65;
    switch (preset) {
      case 'front':
        _targetPos.set(0, centerY, dist);
        _targetLook.set(0, centerY, 0);
        break;
      case 'side':
        _targetPos.set(dist, centerY, 0);
        _targetLook.set(0, centerY, 0);
        break;
      case 'top':
        _targetPos.set(0, boundsHeight + dist * 0.85, 0.12);
        _targetLook.set(0, centerY, 0);
        break;
      case 'interior':
        _targetPos.set(boundsWidth * 0.25, centerY + 0.15, dist * 0.72);
        _targetLook.set(0, centerY, 0);
        break;
      case 'perspective':
      case 'reset':
      default:
        _targetPos.set(dist * 0.68, centerY + boundsHeight * 0.28, dist * 0.86);
        _targetLook.set(0, centerY, 0);
        break;
    }

    const step = isSoftwareGl ? 1 : 6.5;
    if (isSoftwareGl) {
      camera.position.copy(_targetPos);
      ctrl.target.copy(_targetLook);
      ctrl.update();
      transitioningRef.current = false;
      return;
    }

    camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, step, delta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, step, delta);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, step, delta);
    ctrl.target.x = THREE.MathUtils.damp(ctrl.target.x, _targetLook.x, step, delta);
    ctrl.target.y = THREE.MathUtils.damp(ctrl.target.y, _targetLook.y, step, delta);
    ctrl.target.z = THREE.MathUtils.damp(ctrl.target.z, _targetLook.z, step, delta);
    ctrl.update();

    if (camera.position.distanceTo(_targetPos) < 0.015) {
      transitioningRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!isSoftwareGl}
      dampingFactor={0.07}
      minDistance={0.7}
      maxDistance={8.5}
      maxPolarAngle={Math.PI * 0.495}
      onStart={() => {
        transitioningRef.current = false;
      }}
    />
  );
}

function HandleMesh({
  style,
  color,
  orientation,
  position,
  doorWidth,
}: {
  style: FurnitureConfig['hardware']['handleStyle'];
  color: string;
  orientation: 'vertical' | 'horizontal';
  position: [number, number, number];
  doorWidth?: number;
}) {
  if (style === 'none') return null;

  const matProps = { color, metalness: 0.78, roughness: 0.24 };

  if (style === 'knob') {
    return (
      <group position={position}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.014, 0.01, 0.022, 18]} />
          <meshStandardMaterial {...matProps} />
        </mesh>
      </group>
    );
  }

  if (style === 'recessed') {
    return (
      <mesh position={[position[0], position[1], position[2] - 0.008]}>
        <boxGeometry args={orientation === 'vertical' ? [0.024, 0.11, 0.008] : [0.11, 0.024, 0.008]} />
        <meshStandardMaterial {...matProps} />
      </mesh>
    );
  }

  if (style === 'profile') {
    const len = orientation === 'vertical' ? 0.28 : Math.min(0.24, (doorWidth ?? 0.4) * 0.45);
    return (
      <mesh position={position} castShadow>
        <boxGeometry args={orientation === 'vertical' ? [0.014, len, 0.02] : [len, 0.014, 0.02]} />
        <meshStandardMaterial {...matProps} />
      </mesh>
    );
  }

  return null;
}

function BarHandle({
  style,
  color,
  orientation,
  position,
  doorWidth,
}: {
  style: FurnitureConfig['hardware']['handleStyle'];
  color: string;
  orientation: 'vertical' | 'horizontal';
  position: [number, number, number];
  doorWidth?: number;
}) {
  if (style === 'none') return null;
  if (style !== 'bar') {
    return (
      <HandleMesh
        style={style}
        color={color}
        orientation={orientation}
        position={position}
        doorWidth={doorWidth}
      />
    );
  }
  const barLen = orientation === 'vertical' ? 0.38 : Math.min(0.18, (doorWidth ?? 0.4) * 0.4);
  return (
    <group position={position} rotation={[0, 0, orientation === 'horizontal' ? Math.PI / 2 : 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.0055, 0.0055, barLen, 12]} />
        <meshStandardMaterial color={color} metalness={0.82} roughness={0.22} />
      </mesh>
      <mesh position={[0, barLen * 0.36, -0.01]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.004, 0.004, 0.02, 8]} />
        <meshStandardMaterial color={color} metalness={0.82} roughness={0.22} />
      </mesh>
      <mesh position={[0, -barLen * 0.36, -0.01]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.004, 0.004, 0.02, 8]} />
        <meshStandardMaterial color={color} metalness={0.82} roughness={0.22} />
      </mesh>
    </group>
  );
}

function AnimatedDoor({
  door,
  doorsOpen,
  material,
  glassMaterial,
  handleStyle,
  handleColor,
}: {
  door: DoorSpec;
  doorsOpen: boolean;
  material: THREE.MeshStandardMaterial;
  glassMaterial: THREE.MeshStandardMaterial;
  handleStyle: FurnitureConfig['hardware']['handleStyle'];
  handleColor: string;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const g = groupRef.current;
    if (!g) return;
    if (door.style === 'hinged') {
      const targetAngle = doorsOpen
        ? door.hingeSide === 'left'
          ? -Math.PI * 0.46
          : Math.PI * 0.46
        : 0;
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, targetAngle, 7, delta);
    } else {
      const targetX = door.pivotPosition[0] + (doorsOpen ? door.slideDirection * door.slideDistance : 0);
      g.position.x = THREE.MathUtils.damp(g.position.x, targetX, 7, delta);
    }
  });

  const [dw, dh, dt] = door.size;
  const stile = Math.min(0.052, dw * 0.14);
  const rail = Math.min(0.055, dh * 0.08);
  const innerW = Math.max(0.04, dw - stile * 2);
  const innerH = Math.max(0.04, dh - rail * 2);

  return (
    <group ref={groupRef} position={door.pivotPosition}>
      {door.isGlazed && innerW > 0.04 && innerH > 0.04 ? (
        <group position={door.panelOffset}>
          {/* Left & Right Stile */}
          <mesh position={[-dw / 2 + stile / 2, 0, 0]} material={material} castShadow receiveShadow>
            <boxGeometry args={[stile, dh, dt]} />
          </mesh>
          <mesh position={[dw / 2 - stile / 2, 0, 0]} material={material} castShadow receiveShadow>
            <boxGeometry args={[stile, dh, dt]} />
          </mesh>
          {/* Top & Bottom Rail */}
          <mesh position={[0, dh / 2 - rail / 2, 0]} material={material} castShadow receiveShadow>
            <boxGeometry args={[innerW, rail, dt]} />
          </mesh>
          <mesh position={[0, -dh / 2 + rail / 2, 0]} material={material} castShadow receiveShadow>
            <boxGeometry args={[innerW, rail, dt]} />
          </mesh>
          {/* Architectural Glazed Pane */}
          <mesh position={[0, 0, 0]} material={glassMaterial}>
            <boxGeometry args={[innerW + 0.004, innerH + 0.004, Math.max(0.005, dt * 0.35)]} />
          </mesh>
        </group>
      ) : (
        <mesh position={door.panelOffset} material={material} castShadow receiveShadow>
          <boxGeometry args={door.size} />
        </mesh>
      )}
      <BarHandle
        style={handleStyle}
        color={handleColor}
        orientation={door.handleOrientation}
        position={[
          door.panelOffset[0] + door.handleOffset[0],
          door.panelOffset[1] + door.handleOffset[1],
          door.panelOffset[2] + door.handleOffset[2],
        ]}
        doorWidth={door.size[0]}
      />
    </group>
  );
}

function AnimatedDrawer({
  drawer,
  doorsOpen,
  frontMaterial,
  boxMaterial,
  handleStyle,
  handleColor,
}: {
  drawer: DrawerSpec;
  doorsOpen: boolean;
  frontMaterial: THREE.MeshStandardMaterial;
  boxMaterial: THREE.MeshStandardMaterial;
  handleStyle: FurnitureConfig['hardware']['handleStyle'];
  handleColor: string;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const pullOut = doorsOpen ? Math.min(0.24, drawer.boxSize[2] * 0.55) : 0;
    const targetZ = drawer.position[2] + pullOut;
    g.position.z = THREE.MathUtils.damp(g.position.z, targetZ, 7, delta);
  });

  return (
    <group ref={groupRef} position={drawer.position}>
      <mesh material={frontMaterial} castShadow receiveShadow>
        <boxGeometry args={drawer.frontSize} />
      </mesh>
      <mesh
        position={[0, 0, -drawer.boxSize[2] / 2 - drawer.frontSize[2] / 2 + 0.005]}
        material={boxMaterial}
        castShadow
        receiveShadow
      >
        <boxGeometry args={drawer.boxSize} />
      </mesh>
      <BarHandle
        style={handleStyle}
        color={handleColor}
        orientation="horizontal"
        position={drawer.handleOffset}
        doorWidth={drawer.frontSize[0]}
      />
    </group>
  );
}

function ParametricFurnitureModel({
  config,
  materials,
  patterns,
}: {
  config: FurnitureConfig;
  materials: MaterialOption[];
  patterns: PatternOption[];
}) {
  const { gl } = useThree();
  const maxAniso = gl.capabilities.getMaxAnisotropy();

  const layout = useMemo(() => computeFurnitureLayout(config), [config]);
  const activePattern = useMemo(
    () => patterns.find((p) => p.id === config.pattern.patternId),
    [patterns, config.pattern.patternId]
  );

  const roleMaterials = useMemo(() => {
    const makeMat = (
      role: keyof FurnitureConfig['materials'],
      usePattern: boolean
    ): THREE.MeshStandardMaterial => {
      const matId = config.materials[role];
      const matOpt = materials.find((m) => m.id === matId) ?? materials[0];
      const color = config.colors[role];
      const tex = getProceduralSurfaceTextures(
        color,
        matOpt?.grainType ?? 'matte',
        usePattern ? activePattern : undefined,
        maxAniso
      );
      return new THREE.MeshStandardMaterial({
        map: tex.map,
        bumpMap: tex.bumpMap,
        bumpScale: usePattern && activePattern ? activePattern.reliefDepth : 0.005,
        roughness: matOpt?.roughness ?? 0.6,
        metalness: matOpt?.metalness ?? 0.04,
      });
    };

    const bodyPlain = makeMat('body', false);
    const bodyPatterned = makeMat('body', config.pattern.applyToSides);
    const doorsPlain = makeMat('doors', false);
    const doorsPatterned = makeMat('doors', config.pattern.applyToDoors);
    const drawersPlain = makeMat('drawers', false);
    const drawersPatterned = makeMat('drawers', config.pattern.applyToDrawers);
    const shelves = makeMat('shelves', false);
    const accentPlain = makeMat('accent', false);
    const accentPatterned = makeMat('accent', config.pattern.applyToAccent);

    const cushionTex = getProceduralSurfaceTextures(
      config.colors.accent,
      'matte',
      undefined,
      maxAniso
    );
    const cushion = new THREE.MeshStandardMaterial({
      map: cushionTex.map,
      bumpMap: cushionTex.bumpMap,
      bumpScale: 0.008,
      roughness: 0.88,
      metalness: 0.0,
    });

    const glass = new THREE.MeshStandardMaterial({
      color: '#DFE8EB',
      transparent: true,
      opacity: 0.32,
      roughness: 0.08,
      metalness: 0.12,
      depthWrite: false,
    });

    const mirror = new THREE.MeshStandardMaterial({
      color: '#E6ECEF',
      metalness: 0.96,
      roughness: 0.04,
    });

    return {
      bodyPlain,
      bodyPatterned,
      doorsPlain,
      doorsPatterned,
      drawersPlain,
      drawersPatterned,
      shelves,
      accentPlain,
      accentPatterned,
      cushion,
      glass,
      mirror,
    };
  }, [config, materials, activePattern, maxAniso]);

  const overrideMaterials = useMemo(() => {
    const map = new Map<string, THREE.MeshStandardMaterial>();
    for (const panel of layout.panels) {
      if (panel.colorOverride && !map.has(panel.colorOverride)) {
        const tex = getProceduralSurfaceTextures(
          panel.colorOverride,
          panel.role === 'cushion' ? 'matte' : 'wood',
          undefined,
          maxAniso
        );
        map.set(
          panel.colorOverride,
          new THREE.MeshStandardMaterial({
            map: tex.map,
            bumpMap: tex.bumpMap,
            bumpScale: panel.role === 'cushion' ? 0.008 : 0.005,
            roughness: panel.role === 'cushion' ? 0.88 : 0.58,
            metalness: 0.02,
          })
        );
      }
    }
    return map;
  }, [layout.panels, maxAniso]);

  useEffect(() => {
    return () => {
      Object.values(roleMaterials).forEach((m) => m.dispose());
      overrideMaterials.forEach((m) => m.dispose());
    };
  }, [roleMaterials, overrideMaterials]);

  const legColor =
    config.hardware.legStyle === 'metal_pin' ? config.hardware.handleColor : config.colors.body;
  const legMetal = config.hardware.legStyle === 'metal_pin' ? 0.85 : 0.05;
  const legRough = config.hardware.legStyle === 'metal_pin' ? 0.22 : 0.55;

  return (
    <group>
      {/* Structural Carcass, Shelves, Cushions & Dividers */}
      {layout.panels.map((panel) => {
        let mat = panel.colorOverride
          ? overrideMaterials.get(panel.colorOverride) ?? roleMaterials.bodyPlain
          : roleMaterials.bodyPlain;
        if (!panel.colorOverride) {
          if (panel.role === 'body') {
            mat = panel.applyPattern ? roleMaterials.bodyPatterned : roleMaterials.bodyPlain;
          } else if (panel.role === 'shelves') {
            mat = roleMaterials.shelves;
          } else if (panel.role === 'accent') {
            mat = panel.applyPattern ? roleMaterials.accentPatterned : roleMaterials.accentPlain;
          } else if (panel.role === 'cushion') {
            mat = roleMaterials.cushion;
          } else if (panel.role === 'glass') {
            mat = roleMaterials.glass;
          } else if (panel.role === 'doors') {
            mat = panel.applyPattern ? roleMaterials.doorsPatterned : roleMaterials.doorsPlain;
          } else if (panel.role === 'drawers') {
            mat = panel.applyPattern ? roleMaterials.drawersPatterned : roleMaterials.drawersPlain;
          }
        }
        return (
          <mesh
            key={panel.id}
            position={panel.position}
            material={mat}
            castShadow={panel.role !== 'glass'}
            receiveShadow
          >
            <boxGeometry args={panel.size} />
          </mesh>
        );
      })}

      {/* Drawers */}
      {layout.drawers.map((drawer) => (
        <AnimatedDrawer
          key={drawer.id}
          drawer={drawer}
          doorsOpen={config.doorsOpen}
          frontMaterial={
            drawer.applyPattern ? roleMaterials.drawersPatterned : roleMaterials.drawersPlain
          }
          boxMaterial={roleMaterials.shelves}
          handleStyle={config.hardware.handleStyle}
          handleColor={config.hardware.handleColor}
        />
      ))}

      {/* Doors */}
      {layout.doors.map((door) => (
        <AnimatedDoor
          key={door.id}
          door={door}
          doorsOpen={config.doorsOpen}
          material={door.applyPattern ? roleMaterials.doorsPatterned : roleMaterials.doorsPlain}
          glassMaterial={roleMaterials.glass}
          handleStyle={config.hardware.handleStyle}
          handleColor={config.hardware.handleColor}
        />
      ))}

      {/* Hardware: Legs, Garment Rods, LED Strips & Mirrors */}
      {layout.hardware.map((hw) => {
        if (hw.kind === 'leg') {
          return (
            <mesh key={hw.id} position={hw.position} castShadow receiveShadow>
              <cylinderGeometry
                args={[
                  hw.size[0] * 0.52,
                  config.hardware.legStyle === 'metal_pin' ? hw.size[0] * 0.28 : hw.size[0] * 0.36,
                  hw.size[1],
                  16,
                ]}
              />
              <meshStandardMaterial color={legColor} metalness={legMetal} roughness={legRough} />
            </mesh>
          );
        }
        if (hw.kind === 'rod') {
          return (
            <mesh key={hw.id} position={hw.position} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.012, 0.012, hw.size[0], 16]} />
              <meshStandardMaterial color="#C8C8C4" metalness={0.88} roughness={0.2} />
            </mesh>
          );
        }
        if (hw.kind === 'rod_mount') {
          return (
            <mesh key={hw.id} position={hw.position}>
              <boxGeometry args={hw.size} />
              <meshStandardMaterial color="#8E8E89" metalness={0.75} roughness={0.3} />
            </mesh>
          );
        }
        if (hw.kind === 'mirror') {
          return (
            <mesh key={hw.id} position={hw.position} material={roleMaterials.mirror} receiveShadow>
              <boxGeometry args={hw.size} />
            </mesh>
          );
        }
        if (hw.kind === 'led_strip') {
          return (
            <group key={hw.id} position={hw.position}>
              <mesh>
                <boxGeometry args={hw.size} />
                <meshStandardMaterial
                  color="#FFF2D6"
                  emissive="#FFD58A"
                  emissiveIntensity={2.2}
                />
              </mesh>
              <pointLight
                position={[0, -0.08, 0]}
                color="#FFE2B0"
                intensity={0.45}
                distance={1.6}
                decay={2}
              />
            </group>
          );
        }
        return null;
      })}
    </group>
  );
}

export const FurnitureScene = forwardRef<FurnitureSceneHandle, FurnitureSceneProps>(
  function FurnitureScene({ config, materials, patterns, className = '' }, ref) {
    const [preset, setPreset] = useState<CameraPreset>('perspective');
    const [presetTrigger, setPresetTrigger] = useState(0);
    const [contextLost, setContextLost] = useState(false);
    const canvasElRef = useRef<HTMLCanvasElement | null>(null);
    const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);

    useImperativeHandle(ref, () => ({
      captureSnapshot: () => {
        if (!canvasElRef.current) return '';
        try {
          return canvasElRef.current.toDataURL('image/png');
        } catch {
          return '';
        }
      },
      setCameraPreset: (nextPreset: CameraPreset) => {
        setPreset(nextPreset);
        setPresetTrigger((n) => n + 1);
      },
    }));

    const boundsW = config.widthCm / 100;
    const boundsH = config.heightCm / 100;
    const boundsD = config.depthCm / 100;

    if (contextLost) {
      return (
        <div
          className={`flex flex-col items-center justify-center bg-[#EEEEEA] text-[#20201E] p-8 ${className}`}
        >
          <p className="text-sm font-medium mb-3">
            3D WebGL viewport paused. Restore graphics context to continue.
          </p>
          <button
            type="button"
            onClick={() => setContextLost(false)}
            className="px-4 py-2 text-xs font-medium bg-[#20201E] text-white rounded-lg"
          >
            Reload 3D Viewport
          </button>
        </div>
      );
    }

    return (
      <div className={`relative w-full h-full bg-[#F2EFE9] select-none ${className}`}>
        <Canvas
          shadows={!isSoftwareGl}
          dpr={isSoftwareGl ? 1 : [1, 2]}
          camera={{ position: [2.2, 1.85, 2.9], fov: 38, near: 0.1, far: 40 }}
          gl={{
            antialias: !isSoftwareGl,
            preserveDrawingBuffer: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
            powerPreference: 'high-performance',
          }}
          onCreated={({ gl }) => {
            gl.outputColorSpace = THREE.SRGBColorSpace;
            canvasElRef.current = gl.domElement;
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setContextLost(true);
            });
            gl.domElement.addEventListener('webglcontextrestored', () => {
              setContextLost(false);
            });
          }}
        >
          <color attach="background" args={['#F2EFE9']} />
          <fog attach="fog" args={['#F2EFE9', 9, 22]} />
          <StudioEnvironmentSetup />

          {/* 3-Point Warm/Cool Studio Rig */}
          <hemisphereLight args={['#EEF2F6', '#D8C3A5', 0.65]} />
          <directionalLight
            position={[4.2, 6.5, 4.8]}
            intensity={1.55}
            color="#FFF7EC"
            castShadow={!isSoftwareGl}
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0004}
            shadow-normalBias={0.02}
            shadow-camera-left={-3}
            shadow-camera-right={3}
            shadow-camera-top={3.5}
            shadow-camera-bottom={-1}
          />
          <directionalLight position={[-4, 3, -3.5]} intensity={0.45} color="#DCE6F2" />

          <ParametricFurnitureModel
            config={config}
            materials={materials}
            patterns={patterns}
          />

          {/* Subtle Studio Floor & Grounding Shadow */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} receiveShadow>
            <circleGeometry args={[12, 48]} />
            <meshStandardMaterial color="#EAE5DC" roughness={0.92} metalness={0.0} />
          </mesh>
          {!isSoftwareGl && (
            <ContactShadows
              position={[0, 0.001, 0]}
              opacity={0.38}
              scale={6.5}
              blur={2.2}
              far={2.5}
              resolution={256}
              color="#2A241E"
            />
          )}

          <CameraController
            preset={preset}
            presetTrigger={presetTrigger}
            boundsHeight={boundsH}
            boundsWidth={boundsW}
            boundsDepth={boundsD}
            isSoftwareGl={isSoftwareGl}
          />
        </Canvas>
      </div>
    );
  }
);
