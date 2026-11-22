// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R3B
import { useMemo } from 'react'

import { useCaseStore } from '../store/caseStore'
import { applyLiveOccupancy } from './detectionResults'

/** 读取当前检测结果，并随盲道多边形变化实时重算占用状态。 */
export function useLiveDetections() {
  const detections = useCaseStore((state) => state.detections)
  const polygons = useCaseStore((state) => state.polygons)

  return useMemo(
    () => (detections === null ? null : applyLiveOccupancy(detections, polygons)),
    [detections, polygons],
  )
}