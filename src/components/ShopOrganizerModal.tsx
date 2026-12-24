/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  X,
  GripVertical,
  LayoutGrid,
  Users,
  Sparkles,
  CheckCircle2,
  RotateCcw,
  Palette,
  Sun,
} from 'lucide-react';
import { CustomerOrder, GameSaveData, ShopCustomization } from '../types/game';
import {
  ACCENT_COLOR_OPTIONS,
  DEFAULT_SHOP_CUSTOMIZATION,
  FLOOR_FINISH_OPTIONS,
  LIGHTING_MOOD_OPTIONS,
  WALL_COLOR_OPTIONS,
} from '../game/expansion';
import { formatBRL } from '../game/money';
import { sound } from '../services/audio';

export interface ShopZoneSpec {
  id: string;
  label: string;
  subtitle: string;
  accent: string;
}

export const DEFAULT_SHOP_ZONES: ShopZoneSpec[] = [
  {
    id: 'balcao_atendimento',
    label: 'Balcão de Atendimento',
    subtitle: 'Recepção de clientes e entrega rápida de pedidos.',
    accent: 'text-emerald-400',
  },
  {
    id: 'vitrine_exposicao',
    label: 'Vitrine & Exposição',
    subtitle: 'Atração visual na fachada para pedestres da avenida.',
    accent: 'text-sky-400',
  },
  {
    id: 'bancada_producao',
    label: 'Bancada Técnica & Produção',
    subtitle: 'Área de execução operacional e equipamentos do segmento.',
    accent: 'text-amber-400',
  },
  {
    id: 'mesa_gestao',
    label: 'Mesa de Gestão & Caixa',
    subtitle: 'Controle financeiro, metas diárias e planejamento.',
    accent: 'text-indigo-400',
  },
];

export const DEFAULT_SHOP_ZONE_IDS = DEFAULT_SHOP_ZONES.map((z) => z.id);

interface ShopOrganizerModalProps {
  gameData: GameSaveData;
  onClose: () => void;
  onReorderZones: (nextZoneIds: string[]) => void;
  onReorderOrders: (nextOrders: CustomerOrder[]) => void;
  onUpdateCustomization: (next: ShopCustomization) => void;
}

const SortableZoneItem: React.FC<{ zone: ShopZoneSpec; positionIndex: number }> = ({
  zone,
  positionIndex,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: zone.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
        isDragging
          ? 'bg-slate-800 border-emerald-500 shadow-2xl'
          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Arrastar ${zone.label}`}
        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-grab active:cursor-grabbing touch-none"
      >
        <GripVertical className="w-4 h-4" />
      </button>

      <div className="w-6 h-6 rounded-md bg-slate-900 border border-slate-800 text-[11px] font-mono-numbers font-bold text-slate-300 flex items-center justify-center shrink-0">
        {positionIndex + 1}
      </div>

      <div className="min-w-0 flex-1">
        <div className={`text-xs font-bold ${zone.accent}`}>{zone.label}</div>
        <div className="text-[11px] text-slate-400 truncate">{zone.subtitle}</div>
      </div>

      <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider shrink-0">
        {positionIndex === 0 ? 'Destaque 3D' : `Setor ${positionIndex + 1}`}
      </span>
    </div>
  );
};

const SortableOrderItem: React.FC<{ order: CustomerOrder; rank: number }> = ({ order, rank }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: order.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
        isDragging
          ? 'bg-slate-800 border-sky-500 shadow-2xl'
          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Priorizar pedido de ${order.customerName}`}
        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-grab active:cursor-grabbing touch-none"
      >
        <GripVertical className="w-4 h-4" />
      </button>

      <div
        className={`w-6 h-6 rounded-md text-[11px] font-mono-numbers font-extrabold flex items-center justify-center shrink-0 ${
          rank === 0
            ? 'bg-emerald-500 text-slate-950'
            : 'bg-slate-900 border border-slate-800 text-slate-300'
        }`}
      >
        #{rank + 1}
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-white truncate">
          {order.customerName}{' '}
          <span className="text-[11px] font-normal text-slate-400">· {order.title}</span>
        </div>
        <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
          <span>{order.customerType}</span>
          <span>·</span>
          <span>Perfil: {order.tolerance}</span>
        </div>
      </div>

      <div className="text-right font-mono-numbers shrink-0">
        <div className="text-xs font-bold text-emerald-400">{formatBRL(order.budget)}</div>
        <div className="text-[10px] text-slate-500">Insumo {formatBRL(order.suppliesCost)}</div>
      </div>
    </div>
  );
};

export const ShopOrganizerModal: React.FC<ShopOrganizerModalProps> = ({
  gameData,
  onClose,
  onReorderZones,
  onReorderOrders,
  onUpdateCustomization,
}) => {
  const [tab, setTab] = useState<'layout' | 'style3d'>('layout');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const orderedZoneIds = useMemo(() => {
    const saved = gameData.shopLayoutSlots;
    if (!saved || saved.length === 0) return DEFAULT_SHOP_ZONE_IDS;
    const valid = saved.filter((id) => DEFAULT_SHOP_ZONE_IDS.includes(id));
    const missing = DEFAULT_SHOP_ZONE_IDS.filter((id) => !valid.includes(id));
    return [...valid, ...missing];
  }, [gameData.shopLayoutSlots]);

  const orderedZones = useMemo(
    () =>
      orderedZoneIds
        .map((id) => DEFAULT_SHOP_ZONES.find((z) => z.id === id))
        .filter((z): z is ShopZoneSpec => Boolean(z)),
    [orderedZoneIds]
  );

  const customization: ShopCustomization = gameData.shopCustomization ?? DEFAULT_SHOP_CUSTOMIZATION;
  const activeOrders = gameData.activeOrders || [];

  const handleZoneDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = orderedZoneIds.indexOf(String(active.id));
    const newIndex = orderedZoneIds.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;
    sound.playClick();
    onReorderZones(arrayMove(orderedZoneIds, oldIndex, newIndex));
  };

  const handleOrderDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = activeOrders.findIndex((o) => o.id === String(active.id));
    const newIndex = activeOrders.findIndex((o) => o.id === String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;
    sound.playClick();
    onReorderOrders(arrayMove(activeOrders, oldIndex, newIndex));
  };

  const updateStyle = (patch: Partial<ShopCustomization>) => {
    sound.playClick();
    onUpdateCustomization({
      ...customization,
      ...patch,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-3 sm:p-6">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/80">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <LayoutGrid className="w-4 h-4" />
              <span>ATELIÊ & ORGANIZAÇÃO DA LOJA 3D</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Layout, Fila de Clientes & Personalização 3D
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            aria-label="Fechar organizador da loja"
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Abas */}
        <div className="flex items-center gap-2 px-6 py-2.5 bg-slate-950/60 border-b border-slate-800">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setTab('layout');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'layout'
                ? 'bg-emerald-600/20 border border-emerald-500/60 text-emerald-300'
                : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Setores & Prioridade da Fila</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setTab('style3d');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'style3d'
                ? 'bg-sky-600/20 border border-sky-500/60 text-sky-300'
                : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Cores, Piso & Iluminação 3D</span>
          </button>
        </div>

        {tab === 'layout' ? (
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Painel 1: Ordem dos Setores do Estabelecimento */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    <span>Fluxo dos Setores Internos (3D)</span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    O setor #1 recebe faixa luminosa e totem de destaque no piso 3D da sua loja.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onReorderZones(DEFAULT_SHOP_ZONE_IDS);
                  }}
                  title="Restaurar ordem padrão"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleZoneDragEnd}
              >
                <SortableContext items={orderedZoneIds} strategy={verticalListSortingStrategy}>
                  <div className="space-y-2">
                    {orderedZones.map((zone, idx) => (
                      <SortableZoneItem key={zone.id} zone={zone} positionIndex={idx} />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>

              <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-800/40 text-[11px] text-emerald-200 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  O destaque visual atualiza instantaneamente na loja 3D e fica salvo no slot atual.
                </span>
              </div>
            </section>

            {/* Painel 2: Prioridade da Fila de Clientes */}
            <section className="space-y-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-sky-400" />
                  <span>Prioridade da Fila de Atendimento ({activeOrders.length})</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Arraste um pedido para o topo (#1) para que você ou seus balconistas 3D o atendam
                  primeiro.
                </p>
              </div>

              {activeOrders.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-950 border border-slate-800 text-center text-xs text-slate-400">
                  Todos os pedidos do expediente atual já foram atendidos. Encerre o dia para receber
                  uma nova fila de clientes.
                </div>
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleOrderDragEnd}
                >
                  <SortableContext
                    items={activeOrders.map((o) => o.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-2">
                      {activeOrders.map((order, idx) => (
                        <SortableOrderItem key={order.id} order={order} rank={idx} />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
            </section>
          </div>
        ) : (
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
            {/* Cor das Paredes */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Paleta das Paredes da Loja 3D</h3>
                <button
                  type="button"
                  onClick={() => updateStyle({ ...DEFAULT_SHOP_CUSTOMIZATION })}
                  className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restaurar padrão
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {WALL_COLOR_OPTIONS.map((opt) => {
                  const selected = customization.wallColor === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateStyle({ wallColor: opt.id })}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-slate-800 border-emerald-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span
                        className="block w-full h-7 rounded-md border border-white/10 mb-1.5"
                        style={{ backgroundColor: opt.swatch }}
                      />
                      <span className="text-[11px] font-bold block truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Cor de Destaque da Marca / Mobília */}
            <section className="space-y-2.5">
              <h3 className="text-sm font-bold text-white">
                Cor de Destaque (Balcão, Detalhes & Uniforme)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {ACCENT_COLOR_OPTIONS.map((opt) => {
                  const selected = customization.accentColor === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateStyle({ accentColor: opt.id })}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-slate-800 border-emerald-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span
                        className="block w-full h-7 rounded-md border border-white/10 mb-1.5"
                        style={{ backgroundColor: opt.swatch }}
                      />
                      <span className="text-[11px] font-bold block truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Acabamento do Piso */}
            <section className="space-y-2.5">
              <h3 className="text-sm font-bold text-white">Acabamento do Piso Interior</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {FLOOR_FINISH_OPTIONS.map((opt) => {
                  const selected = customization.floorFinish === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateStyle({ floorFinish: opt.id })}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                        selected
                          ? 'bg-slate-800 border-emerald-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span
                        className="w-7 h-7 rounded-lg border border-white/15 shrink-0"
                        style={{ backgroundColor: opt.swatch }}
                      />
                      <span className="text-xs font-bold">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Clima de Iluminação Interna */}
            <section className="space-y-2.5">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Sun className="w-4 h-4 text-amber-400" />
                <span>Clima de Iluminação Interna 3D</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                {LIGHTING_MOOD_OPTIONS.map((opt) => {
                  const selected = customization.lightingMood === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateStyle({ lightingMood: opt.id })}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-sky-950/50 border-sky-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center justify-between gap-1">
                        <span>{opt.label}</span>
                        {selected && <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
