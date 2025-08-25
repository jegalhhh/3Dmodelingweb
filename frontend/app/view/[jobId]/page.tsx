'use client';
/// <reference path="../../types/three-shims.d.ts" />

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';

type Manifest = { ply?: string };

export default function ViewJobPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cleanup: (() => void) | null = null;
    (async () => {
      try {
        // dynamic imports (avoid SSR / types issues)
        const THREE = await import('three');
        const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
        const { PLYLoader } = await import('three/examples/jsm/loaders/PLYLoader.js');

        const resp = await fetch(`/api/jobs/${jobId}/manifest`);
        if (!resp.ok) throw new Error(`manifest fetch failed: ${resp.status}`);
        const manifest: Manifest = await resp.json();
        if (!manifest.ply) throw new Error('No PLY in manifest');

        const el = containerRef.current!;
        const width = el.clientWidth || 800;
        const height = el.clientHeight || 600;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x111111);
        const camera = new THREE.PerspectiveCamera(60, width / height, 0.01, 1000);
        camera.position.set(0.6, 0.6, 0.6);

        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setSize(width, height);
        el.innerHTML = '';
        el.appendChild(renderer.domElement);

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;

        // Lights
        scene.add(new THREE.AmbientLight(0xffffff, 0.6));
        const dir = new THREE.DirectionalLight(0xffffff, 0.8);
        dir.position.set(1, 1, 1);
        scene.add(dir);

        // Load PLY
        const loader = new PLYLoader();
        const meshGroup = new THREE.Group();
        scene.add(meshGroup);

        await new Promise<void>((resolve, reject) => {
          loader.load(`/api/jobs/${jobId}/models/${manifest.ply}`, (geometry: any) => {
            geometry.computeVertexNormals?.();
            const material = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.1, roughness: 0.9 });
            const mesh = new THREE.Mesh(geometry, material);
            geometry.center?.();
            meshGroup.add(mesh);

            // frame camera
            const box = new THREE.Box3().setFromObject(meshGroup);
            const size = box.getSize(new THREE.Vector3()).length() || 1;
            const center = box.getCenter(new THREE.Vector3());
            controls.target.copy(center);
            camera.near = size / 100;
            camera.far = size * 100;
            camera.updateProjectionMatrix();
            camera.position.copy(center).add(new THREE.Vector3(size * 0.6, size * 0.6, size * 0.6));
            controls.update();
            resolve();
          }, undefined, reject);
        });

        let rafId = 0;
        const animate = () => {
          rafId = requestAnimationFrame(animate);
          controls.update();
          renderer.render(scene, camera);
        };
        animate();

        const onResize = () => {
          const w = el.clientWidth || 800;
          const h = el.clientHeight || 600;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        };
        window.addEventListener('resize', onResize);

        cleanup = () => {
          window.removeEventListener('resize', onResize);
          cancelAnimationFrame(rafId);
          renderer.dispose?.();
        };
      } catch (e: any) {
        setError(e?.message || String(e));
      } finally {
        setLoading(false);
      }
    })();

    return () => {
      try { cleanup && cleanup(); } catch {}
    };
  }, [jobId]);

  return (
    <div style={{display:'flex',flexDirection:'column',height:'100%'}}>
      <div style={{padding:'8px 12px',borderBottom:'1px solid #333',color:'#eee',background:'#1b1b1b'}}>
        <strong>Job:</strong> {String(jobId)}
        {loading && <span style={{marginLeft:8,opacity:0.7}}>(loading...)</span>}
        {error && <span style={{marginLeft:8,color:'#ff8080'}}>{error}</span>}
      </div>
      <div ref={containerRef} style={{flex:1,minHeight:420}} />
    </div>
  );
}
