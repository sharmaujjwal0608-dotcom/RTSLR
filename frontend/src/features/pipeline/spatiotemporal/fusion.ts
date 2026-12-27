/**
 * SpatioTemporalProcessor (Agent 3): composes normalisation, orientation, kinematics, occlusion and
 * segmentation into the PipelineFrame the decision engine reads beside the model's own result.
 *
 * Reads `FrameFeatures` only; the models keep receiving the unchanged object (it is passed through as
 * `PipelineFrame.features`, not copied or modified).
 */
import type { FrameExtras, HandKinematics, PipelineFrame } from "@/features/pipeline/contracts";
import type { FrameFeatures } from "@/types/recognition";
import { KinematicsTracker, type HandKinematicsSample, type KinematicsConfig } from "./kinematics";
import { SpatialNormalizer, type NormalizeConfig } from "./normalize";
import { computeOcclusion, DEFAULT_OCCLUSION_CONFIG, type OcclusionConfig } from "./occlusion";
import { orientationFromPoints } from "./orientation";
import { GestureSegmenter, type SegmenterConfig } from "./segmentation";

export type SpatioTemporalConfig = {
  normalize?: Partial<NormalizeConfig>;
  kinematics?: Partial<KinematicsConfig>;
  occlusion?: Partial<OcclusionConfig>;
  segmenter?: Partial<SegmenterConfig>;
};

export class SpatioTemporalProcessor {
  readonly normalizer: SpatialNormalizer;
  readonly kinematics: KinematicsTracker;
  readonly segmenter: GestureSegmenter;
  readonly occlusionConfig: OcclusionConfig;
  private lastT = NaN;

  constructor(config: SpatioTemporalConfig = {}) {
    this.normalizer = new SpatialNormalizer(config.normalize);
    this.kinematics = new KinematicsTracker(config.kinematics);
    this.segmenter = new GestureSegmenter(config.segmenter);
    this.occlusionConfig = { ...DEFAULT_OCCLUSION_CONFIG, ...config.occlusion };
  }

  reset(): void {
    this.normalizer.reset();
    this.kinematics.reset();
    this.segmenter.reset();
    this.lastT = NaN;
  }

  process(features: FrameFeatures, extras: FrameExtras = {}): PipelineFrame {
    const frame = features.frame;
    const t = features.timestamp;
    if (t < this.lastT) this.reset(); // clock restarted
    this.lastT = t;

    const norm = this.normalizer.process(frame);
    const spatial = norm.spatial;
    const kin: HandKinematicsSample[] = [];
    for (let i = 0; i < frame.hands.length; i++) {
      const h = frame.hands[i];
      kin.push(this.kinematics.update(h.slot, h.landmarks, norm.aspect, norm.scale, t, h.ageFrames));
      if (spatial) {
        spatial.orientation.push({ slot: h.slot, value: orientationFromPoints(spatial.normalizedHands[i].landmarks, h.handedness) });
      }
    }

    const occlusion = computeOcclusion(
      frame,
      extras.face,
      Number.isFinite(norm.shoulderWidth) ? norm.shoulderWidth : norm.scale,
      norm.aspect,
      this.occlusionConfig,
    );
    const segment = this.segmenter.update(t, kin, occlusion.heldOver);
    const q = extras.quality?.score;
    return {
      timestamp: t,
      features,
      extras,
      spatial,
      kinematics: kin as HandKinematics[],
      occlusion,
      segment,
      quality: typeof q === "number" && Number.isFinite(q) ? q : 1,
    };
  }
}
