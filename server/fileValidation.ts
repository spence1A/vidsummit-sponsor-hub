/**
 * Server-side file validation utilities.
 * Validates uploaded files against configured rules (ppi, aspect ratio, duration, naming).
 */

import type { ValidationRule } from "../shared/types";
import type { FileUploadConfig } from "../shared/types";

export interface ValidationResult {
  passed: boolean;
  details: ValidationRule[];
}

/**
 * Validate a file upload against the deliverable's config rules.
 * The actual file bytes are not available here — we rely on metadata
 * provided by the client (mimeType, sizeBytes, ppi, aspectRatio, durationSeconds, fileName).
 */
export function validateFileUpload(
  meta: {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    ppi?: number;
    aspectRatio?: string; // e.g. "16:9"
    durationSeconds?: number;
  },
  config: FileUploadConfig
): ValidationResult {
  const details: ValidationRule[] = [];

  // File type
  if (config.accept && config.accept.length > 0) {
    const passed = config.accept.includes(meta.mimeType);
    details.push({
      rule: "file_type",
      passed,
      message: passed
        ? `File type ${meta.mimeType} is accepted.`
        : `File type ${meta.mimeType} is not accepted. Allowed: ${config.accept.join(", ")}`,
    });
  }

  // File size
  if (config.maxSizeMb) {
    const maxBytes = config.maxSizeMb * 1024 * 1024;
    const passed = meta.sizeBytes <= maxBytes;
    details.push({
      rule: "file_size",
      passed,
      message: passed
        ? `File size ${(meta.sizeBytes / 1024 / 1024).toFixed(1)} MB is within limit.`
        : `File size ${(meta.sizeBytes / 1024 / 1024).toFixed(1)} MB exceeds ${config.maxSizeMb} MB limit.`,
    });
  }

  // PPI (for logos)
  if (config.minPpi && meta.ppi !== undefined) {
    const passed = meta.ppi >= config.minPpi;
    details.push({
      rule: "min_ppi",
      passed,
      message: passed
        ? `Resolution ${meta.ppi} ppi meets the ${config.minPpi} ppi minimum.`
        : `Resolution ${meta.ppi} ppi is below the required ${config.minPpi} ppi minimum.`,
    });
  }

  // Aspect ratio (for ad rolls)
  if (config.requireAspectRatio && meta.aspectRatio) {
    const passed = meta.aspectRatio === config.requireAspectRatio;
    details.push({
      rule: "aspect_ratio",
      passed,
      message: passed
        ? `Aspect ratio ${meta.aspectRatio} is correct.`
        : `Aspect ratio ${meta.aspectRatio} does not match required ${config.requireAspectRatio}.`,
    });
  }

  // Duration (for ad rolls)
  if (config.maxDurationSeconds && meta.durationSeconds !== undefined) {
    const passed = meta.durationSeconds <= config.maxDurationSeconds;
    details.push({
      rule: "max_duration",
      passed,
      message: passed
        ? `Duration ${meta.durationSeconds}s is within the ${config.maxDurationSeconds}s limit.`
        : `Duration ${meta.durationSeconds}s exceeds the ${config.maxDurationSeconds}s maximum.`,
    });
  }

  // Naming convention
  if (config.namingConvention) {
    const passed = validateNamingConvention(meta.fileName, config.namingConvention);
    details.push({
      rule: "naming_convention",
      passed,
      message: passed
        ? `File name follows the required naming convention.`
        : `File name does not follow the required convention: ${config.namingConvention}. Example: ${config.namingExample ?? "N/A"}`,
    });
  }

  const allPassed = details.every((d) => d.passed);
  return { passed: allPassed, details };
}

/**
 * Basic naming convention check.
 * Convention template uses {PLACEHOLDER} tokens.
 * We check that the file name (without extension) has the right number of underscore-separated segments.
 */
function validateNamingConvention(fileName: string, convention: string): boolean {
  const nameWithoutExt = fileName.replace(/\.[^.]+$/, "");
  const expectedSegments = (convention.match(/_/g) ?? []).length + 1;
  const actualSegments = nameWithoutExt.split("_").length;
  return actualSegments >= expectedSegments;
}
