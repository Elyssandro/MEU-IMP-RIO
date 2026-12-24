/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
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
} from 'lucide-react';
import { CustomerOrder, GameSaveData } from '../types/game';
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
        Setor {positionIndex + 1}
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
}) => {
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-3 sm:p-6">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/80">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <LayoutGrid className="w-4 h-4" />
              <span>ORGANIZAÇÃO INTERATIVA DA LOJA · ARRASTE E SOLTE</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Layout dos Setores & Prioridade da Fila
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

        <div className="p-4 sm:p-6 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Painel 1: Ordem dos Setores do Estabelecimento */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>Fluxo dos Setores Internos</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Arraste para definir a ordem de prioridade do layout operacional da sua loja.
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
                Sua configuração de setores é salva automaticamente no slot atual e funciona com
                mouse, teclado ou toque no celular.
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
      </div>
    </div>
  );
};
