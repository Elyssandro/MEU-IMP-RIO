/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Map as MapIcon, Crosshair, ChevronDown, ChevronUp } from 'lucide-react';
import { MinimapEntityData } from '../types/graphics';
import { BRANCH_CATALOG } from '../game/expansion';
import { sound } from '../services/audio';

interface CityMinimapProps {
  getMinimapData: () => MinimapEntityData | null;
  onPanToWorld: (x: number, z: number) => void;
  onCenterProperty: () => void;
  businessName: string;
  ownedBranchIds?: string[];
}

const WORLD_MIN_X = -46;
const WORLD_MAX_X = 46;
const WORLD_MIN_Z = -18;
const WORLD_MAX_Z = 34;

const SVG_W = 196;
const SVG_H = 112;

function worldToSvg(x: number, z: number) {
  const nx = (x - WORLD_MIN_X) / (WORLD_MAX_X - WORLD_MIN_X);
  const nz = (z - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z);
  return {
    sx: Math.max(4, Math.min(SVG_W - 4, nx * SVG_W)),
    sy: Math.max(4, Math.min(SVG_H - 4, nz * SVG_H)),
  };
}

function svgToWorld(sx: number, sy: number) {
  const x = WORLD_MIN_X + (sx / SVG_W) * (WORLD_MAX_X - WORLD_MIN_X);
  const z = WORLD_MIN_Z + (sy / SVG_H) * (WORLD_MAX_Z - WORLD_MIN_Z);
  return { x, z };
}

export const CityMinimap: React.FC<CityMinimapProps> = ({
  getMinimapData,
  onPanToWorld,
  onCenterProperty,
  businessName,
  ownedBranchIds = [],
}) => {
  const [expanded, setExpanded] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [data, setData] = useState<MinimapEntityData | null>(null);

  useEffect(() => {
    if (!expanded) return;
    const poll = () => {
      const next = getMinimapData();
      if (next) setData(next);
    };
    poll();
    const id = window.setInterval(poll, 120);
    return () => window.clearInterval(id);
  }, [expanded, getMinimapData]);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const sx = ((e.clientX - rect.left) / rect.width) * SVG_W;
    const sy = ((e.clientY - rect.top) / rect.height) * SVG_H;
    const target = svgToWorld(sx, sy);
    sound.playClick();
    onPanToWorld(target.x, target.z);
  };

  const propRect = worldToSvg(-7, -5);
  const propRectEnd = worldToSvg(7, 5);
  const roadTop = worldToSvg(WORLD_MIN_X, 9.6).sy;
  const roadBottom = worldToSvg(WORLD_MIN_X, 18.6).sy;
  const roadMid = (roadTop + roadBottom) / 2;

  const actorPoint = data?.playerPos
    ? worldToSvg(data.playerPos.x, data.playerPos.z)
    : data
    ? worldToSvg(data.cameraPos.x, data.cameraPos.z)
    : worldToSvg(0, 7.2);

  return (
    <div
      data-tour="minimap"
      className="pointer-events-auto bg-slate-950/92 border border-slate-800 rounded-xl shadow-2xl overflow-hidden select-none w-[212px]"
    >
      {/* Cabeçalho compacto */}
      <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-800/90 bg-slate-900/90">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setExpanded((prev) => !prev);
          }}
          className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200 hover:text-white cursor-pointer"
        >
          <MapIcon className="w-3.5 h-3.5 text-emerald-400" />
          <span>Minimapa Urbano</span>
          {expanded ? (
            <ChevronUp className="w-3 h-3 text-slate-400" />
          ) : (
            <ChevronDown className="w-3 h-3 text-slate-400" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onCenterProperty();
          }}
          title="Centralizar na minha empresa"
          aria-label="Centralizar na minha empresa"
          className="p-1 rounded text-sky-400 hover:text-sky-300 hover:bg-slate-800 cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5" />
        </button>
      </div>

      {expanded && (
        <div className="p-2 space-y-1.5">
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            onClick={handleSvgClick}
            role="button"
            aria-label="Minimapa interativo — clique para navegar"
            className="w-full h-[112px] rounded-lg bg-slate-900 border border-slate-800 cursor-crosshair block"
          >
            {/* Calçadas */}
            <rect x="0" y={roadTop - 9} width={SVG_W} height="9" fill="#1e293b" />
            <rect x="0" y={roadBottom} width={SVG_W} height="9" fill="#1e293b" />

            {/* Avenida comercial */}
            <rect
              x="0"
              y={roadTop}
              width={SVG_W}
              height={Math.max(8, roadBottom - roadTop)}
              fill="#0f172a"
            />
            <line
              x1="0"
              y1={roadMid}
              x2={SVG_W}
              y2={roadMid}
              stroke="#475569"
              strokeWidth="1"
              strokeDasharray="5 4"
            />

            {/* Vizinhos comerciais */}
            <rect x="14" y="14" width="38" height="28" rx="2" fill="#1e293b" stroke="#334155" strokeWidth="1" />
            <rect x="144" y="14" width="38" height="28" rx="2" fill="#1e293b" stroke="#334155" strokeWidth="1" />
            <rect x="28" y="88" width="44" height="18" rx="2" fill="#1e293b" stroke="#334155" strokeWidth="1" />
            <rect x="122" y="88" width="46" height="18" rx="2" fill="#1e293b" stroke="#334155" strokeWidth="1" />

            {/* Filiais abertas pelo jogador (dourado) */}
            {BRANCH_CATALOG.filter((b) => ownedBranchIds.includes(b.id)).map((branch) => {
              const p = worldToSvg(branch.minimapPos.x, branch.minimapPos.z);
              return (
                <rect
                  key={branch.id}
                  x={p.sx - 6}
                  y={p.sy - 4.5}
                  width="12"
                  height="9"
                  rx="2"
                  fill="#f59e0b"
                  fillOpacity="0.6"
                  stroke="#fde68a"
                  strokeWidth="1.2"
                />
              );
            })}

            {/* Imóvel do Jogador */}
            <rect
              x={propRect.sx}
              y={propRect.sy}
              width={Math.max(18, propRectEnd.sx - propRect.sx)}
              height={Math.max(16, propRectEnd.sy - propRect.sy)}
              rx="2.5"
              fill="#059669"
              fillOpacity="0.45"
              stroke="#34d399"
              strokeWidth="1.5"
            />

            {/* Veículos */}
            {(data?.cars ?? []).map((car, idx) => {
              const p = worldToSvg(car.x, car.z);
              return (
                <rect
                  key={`c-${idx}`}
                  x={p.sx - 3}
                  y={p.sy - 1.6}
                  width="6"
                  height="3.2"
                  rx="1"
                  fill="#fbbf24"
                />
              );
            })}

            {/* Pedestres IA Yuka */}
            {(data?.pedestrians ?? []).map((ped, idx) => {
              const p = worldToSvg(ped.x, ped.z);
              return <circle key={`p-${idx}`} cx={p.sx} cy={p.sy} r="2" fill="#38bdf8" />;
            })}

            {/* Posição do Empreendedor / Câmera */}
            <circle
              cx={actorPoint.sx}
              cy={actorPoint.sy}
              r="3.8"
              fill="#10b981"
              stroke="#ffffff"
              strokeWidth="1.4"
            />
          </svg>

          <div className="flex items-center justify-between text-[10px] text-slate-400 px-0.5">
            <span className="truncate max-w-[116px] text-slate-300 font-medium" title={businessName}>
              {businessName}
            </span>
            <span className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                IA
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                Frota
              </span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
