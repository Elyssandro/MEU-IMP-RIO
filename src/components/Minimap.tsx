/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { SceneViewportHandle } from './SceneViewport';
import { Compass, Maximize2, Minimize2 } from 'lucide-react';
import { sound } from '../services/audio';

interface MinimapProps {
  viewportRef: React.MutableRefObject<SceneViewportHandle | null>;
}

export const Minimap: React.FC<MinimapProps> = ({ viewportRef }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [entityStats, setEntityStats] = useState({ pedestrians: 0, cars: 0 });

  useEffect(() => {
    let animId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderMinimap = () => {
      animId = requestAnimationFrame(renderMinimap);

      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      // Fundo escuro do radar urbano
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, width, height);

      const data = viewportRef.current?.getMinimapData?.();

      const centerX = width / 2;
      const centerY = height / 2;
      const scale = 2.4; // Zoom do radar

      // Desenhar malha de ruas
      ctx.fillStyle = '#1e293b';
      // Avenida horizontal (z=14 no mundo 3D mapeada para Y)
      ctx.fillRect(0, centerY + 14 * scale - 6, width, 12);
      // Rua vertical (x=20 no mundo 3D mapeada para X)
      ctx.fillRect(centerX + 20 * scale - 6, 0, 12, height);

      // Linha central amarela da avenida
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(0, centerY + 14 * scale);
      ctx.lineTo(width, centerY + 14 * scale);
      ctx.stroke();
      ctx.setLineDash([]);

      // Desenhar Posição do Imóvel do Jogador (Centro [0,0])
      const propX = centerX + (data?.propertyPos?.x ?? 0) * scale;
      const propY = centerY + (data?.propertyPos?.z ?? 0) * scale;
      ctx.fillStyle = '#10b981';
      ctx.shadowColor = '#10b981';
      ctx.shadowBlur = 8;
      ctx.fillRect(propX - 6, propY - 6, 12, 12);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(propX - 6, propY - 6, 12, 12);

      // Desenhar Pedestres (pontos ciano em movimento)
      if (data?.pedestrians) {
        ctx.fillStyle = '#38bdf8';
        for (const ped of data.pedestrians) {
          const px = centerX + ped.x * scale;
          const py = centerY + ped.z * scale;
          ctx.beginPath();
          ctx.arc(px, py, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Desenhar Veículos (pontos âmbar em movimento)
      if (data?.cars) {
        ctx.fillStyle = '#f59e0b';
        for (const car of data.cars) {
          const cx = centerX + car.x * scale;
          const cy = centerY + car.z * scale;
          ctx.fillRect(cx - 3, cy - 2, 6, 4);
        }
      }

      // Atualizar estatísticas para o HUD
      if (data) {
        setEntityStats({
          pedestrians: data.pedestrians?.length || 0,
          cars: data.cars?.length || 0,
        });
      }

      // Desenhar Câmera e Cone de Visão
      if (data?.cameraPos) {
        const camX = centerX + data.cameraPos.x * scale;
        const camY = centerY + data.cameraPos.z * scale;

        // Ícone da Câmera
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(camX, camY, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Cone de visão indicador
        const angle = data.cameraAngle || 0;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(camX, camY);
        ctx.lineTo(camX + Math.sin(angle) * 18, camY + Math.cos(angle) * 18);
        ctx.stroke();
      }

      // Borda interna brilhante do radar
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, width - 2, height - 2);
    };

    animId = requestAnimationFrame(renderMinimap);
    return () => cancelAnimationFrame(animId);
  }, [viewportRef]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const scale = 2.4;

    const worldX = (clickX - centerX) / scale;
    const worldZ = (clickY - centerY) / scale;

    viewportRef.current?.panToWorld?.(worldX, worldZ);
    sound.playClick();
  };

  const sizeClass = expanded ? 'w-56 h-56' : 'w-36 h-36';

  return (
    <div className={`absolute left-4 bottom-16 z-20 bg-slate-900/95 border border-slate-700/80 rounded-xl shadow-2xl p-2 backdrop-blur transition-all duration-300 flex flex-col`}>
      {/* Cabeçalho do Minimapa */}
      <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-slate-800 text-[10px] font-bold text-slate-300">
        <div className="flex items-center gap-1.5">
          <Compass className="w-3 h-3 text-emerald-400 animate-spin-slow" />
          <span>MINIMAPA 3D</span>
        </div>
        <button
          onClick={() => {
            sound.playClick();
            setExpanded(!expanded);
          }}
          className="p-1 text-slate-400 hover:text-white rounded transition-colors cursor-pointer"
          title={expanded ? 'Reduzir Minimapa' : 'Ampliar Minimapa'}
          aria-label={expanded ? 'Reduzir Minimapa' : 'Ampliar Minimapa'}
        >
          {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Canvas do Radar */}
      <div className={`relative ${sizeClass} rounded-lg overflow-hidden border border-slate-800 bg-slate-950 transition-all duration-300`}>
        <canvas
          ref={canvasRef}
          width={expanded ? 224 : 144}
          height={expanded ? 224 : 144}
          onClick={handleClick}
          className="w-full h-full block cursor-pointer"
          title="Clique no minimapa para mover a câmera"
        />
        <div className="absolute bottom-1 left-1.5 pointer-events-none text-[8px] font-mono font-bold text-emerald-400 bg-slate-950/80 px-1.5 py-0.5 rounded border border-slate-800">
          ● CIDADE VIVA
        </div>
      </div>

      {/* Rodapé com Estatísticas em Tempo Real */}
      <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-slate-800 text-[9px] text-slate-400 font-medium">
        <span>🚗 {entityStats.cars} Veículos</span>
        <span>🚶 {entityStats.pedestrians} Pedestres</span>
      </div>
    </div>
  );
};
