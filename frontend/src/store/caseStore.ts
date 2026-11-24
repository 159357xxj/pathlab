// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3B 2026-11-22；修改：R4A 2026-11-22；修改：R5A 2026-11-24
import { create } from 'zustand'

import { CONF_FLOOR, DEFAULT_DISPLAY_THRESHOLD, MAX_DISPLAY_THRESHOLD } from '../config/detection'
import type { DetectionTargetData, Sample } from '../content/schema'
import { polygonArea, polygonSelfIntersects, type Point } from '../lib/geometry'

export type CaseSource = 'upload' | 'sample'
export type PolygonLayer = 'image' | 'blindPath' | 'detectionBoxes' | 'analysisMarkers'

export interface TrackPolygon {
  id: string
  points: Point[]
}

export type DetectionTarget = DetectionTargetData

export interface CaseImageInput {
  source: CaseSource
  sampleId: string | null
  imageUrl: string
  imageFile: File | null
  imageWidth: number
  imageHeight: number
  imageName: string
}

export interface LayerVisibility {
  image: boolean
  blindPath: boolean
  detectionBoxes: boolean
  analysisMarkers: boolean
}

export type FinishPolygonResult = 'created' | 'too-few' | 'crossing' | 'zero-area' | 'not-drawing'
export type MoveVertexResult = 'ok' | 'crossing' | 'zero-area' | 'missing'

interface CaseState {
  source: CaseSource | null
  sampleId: string | null
  sample: Sample | null
  imageUrl: string | null
  imageFile: File | null
  imageWidth: number
  imageHeight: number
  imageName: string | null
  polygons: TrackPolygon[]
  detections: DetectionTarget[] | null
  threshold: number
  layers: LayerVisibility
  selectedTargetId: string | null
  hoveredTargetId: string | null
  editingPolygonId: string | null
  isDrawing: boolean
  draftPoints: Point[]
  /** 预设示例的红色 ✕、漏检虚线框和知识点卡片总开关；上传图片不自动判错。 */
  showAiErrors: boolean

  setImage: (image: CaseImageInput) => void
  loadSampleCase: (sample: Sample, imageUrl: string) => void
  clearCase: () => void
  setDetections: (detections: DetectionTarget[] | null) => void
  setThreshold: (threshold: number) => void
  setLayer: (layer: PolygonLayer, visible: boolean) => void
  setShowAiErrors: (visible: boolean) => void
  setSelectedTarget: (id: string | null) => void
  setHoveredTarget: (id: string | null) => void
  setEditingPolygon: (id: string | null) => void
  startDrawing: () => void
  cancelDrawing: () => void
  addDraftPoint: (point: Point) => void
  finishDrawing: () => FinishPolygonResult
  undo: () => 'point' | 'polygon' | 'none'
  deletePolygon: (id: string) => void
  setPolygons: (polygons: TrackPolygon[]) => void
  clearPolygons: () => void
  moveVertex: (polygonId: string, index: number, point: Point) => MoveVertexResult
}

const DEFAULT_LAYERS: LayerVisibility = {
  image: true,
  blindPath: true,
  detectionBoxes: true,
  analysisMarkers: true,
}

let polygonSequence = 0

function nextPolygonId(): string {
  polygonSequence += 1
  return `polygon-${polygonSequence}`
}

function validPolygon(points: Point[]): MoveVertexResult {
  if (polygonSelfIntersects(points)) {
    return 'crossing'
  }
  if (polygonArea(points) <= 0) {
    return 'zero-area'
  }
  return 'ok'
}

/**
 * 当前案例的唯一状态源：检测页、练习页和教学页共读这一份数据。
 * 不接 persist，也不把上传图片写进 localStorage；刷新后丢失符合需求。
 */
export const useCaseStore = create<CaseState>((set, get) => ({
  source: null,
  sampleId: null,
  sample: null,
  imageUrl: null,
  imageFile: null,
  imageWidth: 0,
  imageHeight: 0,
  imageName: null,
  polygons: [],
  detections: null,
  threshold: DEFAULT_DISPLAY_THRESHOLD,
  layers: DEFAULT_LAYERS,
  selectedTargetId: null,
  hoveredTargetId: null,
  editingPolygonId: null,
  isDrawing: false,
  draftPoints: [],
  showAiErrors: true,

  setImage: (image) =>
    set({
      ...image,
      sample: null,
      polygons: [],
      detections: null,
      threshold: DEFAULT_DISPLAY_THRESHOLD,
      selectedTargetId: null,
      hoveredTargetId: null,
      editingPolygonId: null,
      isDrawing: false,
      draftPoints: [],
      layers: DEFAULT_LAYERS,
      showAiErrors: true,
    }),

  loadSampleCase: (sample, imageUrl) =>
    set({
      source: 'sample',
      sampleId: sample.id,
      sample,
      imageUrl,
      imageFile: null,
      imageWidth: sample.width,
      imageHeight: sample.height,
      imageName: sample.image,
      polygons: sample.polygons.map((points, index) => ({
        id: `sample-polygon-${index + 1}`,
        points: points.map(([x, y]) => ({ x, y })),
      })),
      detections: sample.detections.map((detection) => ({ ...detection })),
      threshold: DEFAULT_DISPLAY_THRESHOLD,
      selectedTargetId: null,
      hoveredTargetId: null,
      editingPolygonId: null,
      isDrawing: false,
      draftPoints: [],
      layers: DEFAULT_LAYERS,
      showAiErrors: true,
    }),

  clearCase: () =>
    set({
      source: null,
      sampleId: null,
      sample: null,
      imageUrl: null,
      imageFile: null,
      imageWidth: 0,
      imageHeight: 0,
      imageName: null,
      polygons: [],
      detections: null,
      threshold: DEFAULT_DISPLAY_THRESHOLD,
      selectedTargetId: null,
      hoveredTargetId: null,
      editingPolygonId: null,
      isDrawing: false,
      draftPoints: [],
      showAiErrors: true,
    }),

  setDetections: (detections) =>
    set({ detections, selectedTargetId: null, hoveredTargetId: null }),

  setThreshold: (threshold) =>
    set({
      threshold: Math.min(
        Math.max(threshold, CONF_FLOOR),
        MAX_DISPLAY_THRESHOLD,
      ),
    }),

  setLayer: (layer, visible) =>
    set((state) => ({
      layers: { ...state.layers, [layer]: visible },
    })),

  setShowAiErrors: (visible) => set({ showAiErrors: visible }),

  setSelectedTarget: (id) => set({ selectedTargetId: id }),

  setHoveredTarget: (id) => set({ hoveredTargetId: id }),

  setEditingPolygon: (id) => set({ editingPolygonId: id, isDrawing: false, draftPoints: [] }),

  startDrawing: () =>
    set({
      isDrawing: true,
      draftPoints: [],
      editingPolygonId: null,
      selectedTargetId: null,
      hoveredTargetId: null,
    }),

  cancelDrawing: () => set({ isDrawing: false, draftPoints: [] }),

  addDraftPoint: (point) =>
    set((state) => {
      if (!state.isDrawing) {
        return state
      }
      return { draftPoints: [...state.draftPoints, point] }
    }),

  finishDrawing: () => {
    const state = get()
    if (!state.isDrawing) {
      return 'not-drawing'
    }
    if (state.draftPoints.length < 3) {
      return 'too-few'
    }
    const problem = validPolygon(state.draftPoints)
    if (problem !== 'ok') {
      return problem === 'crossing' ? 'crossing' : 'zero-area'
    }
    const polygon: TrackPolygon = {
      id: nextPolygonId(),
      points: state.draftPoints.map((point) => ({ ...point })),
    }
    set({
      polygons: [...state.polygons, polygon],
      isDrawing: false,
      draftPoints: [],
      editingPolygonId: polygon.id,
    })
    return 'created'
  },

  undo: () => {
    const state = get()
    if (state.isDrawing) {
      if (state.draftPoints.length === 0) {
        return 'none'
      }
      set({ draftPoints: state.draftPoints.slice(0, -1) })
      return 'point'
    }
    if (state.polygons.length === 0) {
      return 'none'
    }
    const removed = state.polygons[state.polygons.length - 1]
    set({
      polygons: state.polygons.slice(0, -1),
      editingPolygonId: state.editingPolygonId === removed.id ? null : state.editingPolygonId,
    })
    return 'polygon'
  },

  deletePolygon: (id) =>
    set((state) => ({
      polygons: state.polygons.filter((polygon) => polygon.id !== id),
      editingPolygonId: state.editingPolygonId === id ? null : state.editingPolygonId,
    })),

  setPolygons: (polygons) =>
    set({ polygons, editingPolygonId: null, isDrawing: false, draftPoints: [] }),

  clearPolygons: () =>
    set({
      polygons: [],
      editingPolygonId: null,
      isDrawing: false,
      draftPoints: [],
      selectedTargetId: null,
      hoveredTargetId: null,
    }),

  moveVertex: (polygonId, index, point) => {
    const state = get()
    const polygon = state.polygons.find((item) => item.id === polygonId)
    if (!polygon || index < 0 || index >= polygon.points.length) {
      return 'missing'
    }
    const points = polygon.points.map((current, currentIndex) =>
      currentIndex === index ? { ...point } : current,
    )
    const problem = validPolygon(points)
    if (problem !== 'ok') {
      return problem
    }
    set({
      polygons: state.polygons.map((item) =>
        item.id === polygonId ? { ...item, points } : item,
      ),
    })
    return 'ok'
  },
}))
