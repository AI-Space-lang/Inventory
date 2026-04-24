"use client";
import React, { useState } from "react";

interface HoldModalProps {
  variant: { id: string; pieces: number; hold: number; attributes: Record<string, string> | null };
  onClose: () => void;
  onConfirm: (variantId: string, holdCount: number) => Promise<void>;
}

export default function HoldModal({ variant, onClose, onConfirm }: HoldModalProps) {
  const maxHold = variant.pieces;
  const [holdVal, setHoldVal] = useState(variant.hold || 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleConfirm = async () => {
    if (holdVal < 0 || holdVal > maxHold) {
      setError(`Must be between 0 and ${maxHold}`);
      return;
    }
    setSaving(true);
    try {
      await onConfirm(variant.id, holdVal);
      onClose();
    } catch {
      setError("Failed to update hold");
    }
    setSaving(false);
  };

  const attrLabel = variant.attributes
    ? Object.values(variant.attributes).join(" / ")
    : variant.id.slice(0, 8);

  return (
    <div className="inv-hold-modal-overlay" onClick={onClose}>
      <div className="inv-hold-modal" onClick={(e) => e.stopPropagation()}>
        <h3>Hold Items</h3>
        <p>Variant: {attrLabel}</p>
        <div className="inv-hold-input-group">
          <label>Hold Quantity (max: {maxHold})</label>
          <input
            type="number"
            className="inv-hold-input"
            min={0}
            max={maxHold}
            value={holdVal}
            onChange={(e) => {
              setError("");
              setHoldVal(Math.max(0, Math.min(maxHold, parseInt(e.target.value) || 0)));
            }}
            autoFocus
          />
          <div className="inv-hold-info">
            <span>Available after hold: {maxHold - holdVal}</span>
            <span>Currently held: {variant.hold || 0}</span>
          </div>
          {error && <div className="inv-hold-error">{error}</div>}
        </div>
        <div className="inv-hold-modal-actions">
          <button className="inv-hold-modal-btn cancel" onClick={onClose}>Cancel</button>
          <button className="inv-hold-modal-btn confirm" onClick={handleConfirm} disabled={saving}>
            {saving ? "Saving..." : "Confirm Hold"}
          </button>
        </div>
      </div>
    </div>
  );
}
