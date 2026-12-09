"""
Blender Python script: Extract Golden 3D Boxing Joint-Angle Benchmarks from local Mixamo FBX clips.
Usage (with Blender CLI):
  blender --background --python scripts/extract-mixamo-golden-poses.py -- pipeline/assets/mixamo/fbx src/lib/coach/golden-poses.json
"""
import json
import math
import os
import sys

try:
    import bpy
    from mathutils import Vector
except ImportError:
    print("Run this script inside Blender: blender --background --python scripts/extract-mixamo-golden-poses.py")
    sys.exit(0)


def angle_deg(a: Vector, b: Vector, c: Vector) -> float:
    ba = (a - b).normalized()
    bc = (c - b).normalized()
    dot = max(-1.0, min(1.0, ba.dot(bc)))
    return round(math.degrees(math.acos(dot)), 1)


def extract_fbx(fbx_path: str) -> dict:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=fbx_path)
    arm = next((o for o in bpy.context.scene.objects if o.type == "ARMATURE"), None)
    if not arm:
        return {}
    scene = bpy.context.scene
    start = int(scene.frame_start)
    end = int(scene.frame_end)
    samples = []
    for f in range(start, end + 1, max(1, (end - start) // 12)):
        scene.frame_set(f)
        pb = arm.pose.bones
        def pos(name: str):
            b = pb.get(name) or pb.get(f"mixamorig:{name}")
            return (arm.matrix_world @ b.head) if b else None
        ls, le, lw = pos("LeftArm"), pos("LeftForeArm"), pos("LeftHand")
        rs, re, rw = pos("RightArm"), pos("RightForeArm"), pos("RightHand")
        if all([ls, le, lw, rs, re, rw]):
            samples.append({
                "frame": f,
                "leftElbowDeg": angle_deg(ls, le, lw),
                "rightElbowDeg": angle_deg(rs, re, rw),
            })
    return {"frames": end - start + 1, "samples": samples}


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    fbx_dir = argv[0] if len(argv) > 0 else "pipeline/assets/mixamo/fbx"
    out_json = argv[1] if len(argv) > 1 else "src/lib/coach/golden-poses.json"
    result = {}
    if os.path.isdir(fbx_dir):
        for fn in sorted(os.listdir(fbx_dir)):
            if fn.lower().endswith(".fbx"):
                clip_id = os.path.splitext(fn)[0]
                result[clip_id] = extract_fbx(os.path.join(fbx_dir, fn))
    with open(out_json, "w", encoding="utf-8") as fh:
        json.dump(result, fh, indent=2)
    print(f"[FEINT] Exported {len(result)} golden Mixamo pose templates -> {out_json}")


if __name__ == "__main__":
    main()
