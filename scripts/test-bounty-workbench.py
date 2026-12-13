import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("workbench", Path(__file__).with_name("bounty-workbench.py"))
w = importlib.util.module_from_spec(spec)
spec.loader.exec_module(w)

class WorkbenchTest(unittest.TestCase):
    def test_index_and_build(self):
        with tempfile.TemporaryDirectory() as root:
            root = Path(root)
            audit, evidence, source, out = [root / n for n in ("audit", "evidence", "source", "out")]
            w.write(audit / "translation-candidates.json", [{"key": "item.create.shaft", "label": "Shaft", "source": "create.jar"}])
            w.write(audit / "item-tags.json", [])
            w.write(audit / "recipes.json", [{"id": "create:shaft", "source": "create.jar", "data": {"type": "minecraft:crafting_shapeless", "ingredients": [{"item": "create:andesite_alloy"}], "result": {"item": "create:shaft", "count": 6}}}])
            w.index(audit, evidence)
            self.assertEqual(w.read(evidence / "direct-inputs.json")["create:shaft"], ["create:andesite_alloy"])
            w.write(source / "values.json", {"items": {"create:shaft": {"worth": 5, "tier": "early"}, "create:andesite_alloy": {"worth": 25, "tier": "early"}}})
            w.write(source / "engineer.json", {"objectives": [{"id": "create:shaft", "amount": [1, 64]}], "rewards": [{"id": "create:andesite_alloy", "amount": [1, 8]}]})
            # No complete index for this synthetic reward; build without evidence first.
            w.build(source, out)
            self.assertEqual(w.read(out / "bountiful.json")["objectiveModifier"], -20)
            with self.assertRaises(ValueError):
                w.build(source, out)
            # Verify the reciprocal guard on a fully indexed fixture.
            items = w.read(evidence / "items.json")
            items["item/create:andesite_alloy"] = {}
            w.write(evidence / "items.json", items)
            out2 = root / "out2"
            w.build(source, out2, evidence)
            pool = w.read(out2 / "bounty_pools/pp7_engineer_objs.json")
            self.assertEqual(next(iter(pool["content"].values()))["forbids"], [{"type": "item", "content": "create:andesite_alloy"}])

    def test_active_professions(self):
        with tempfile.TemporaryDirectory() as root:
            root = Path(root)
            source, out = root / "source", root / "out"
            w.write(source / "values.json", {"items": {
                "minecraft:wheat": {"worth": 20, "tier": "early"},
                "minecraft:bread": {"worth": 60, "tier": "early"},
            }})
            w.write(source / "farmer.json", {
                "objectives": [{"id": "minecraft:wheat", "amount": [1, 8]}],
                "rewards": [{"id": "minecraft:bread", "amount": [1, 2]}],
            })
            w.write(source / "engineer.json", {"inactive": True})
            w.write(source / "active.json", ["farmer"])
            w.build(source, out, require_all=True)
            self.assertEqual(
                sorted(p.stem for p in (out / "bounty_decrees").glob("*.json")),
                ["pp7_farmer"],
            )
            self.assertEqual(
                sorted(p.stem for p in (out / "bounty_pools").glob("*.json")),
                ["pp7_farmer_objs", "pp7_farmer_rews"],
            )
            for invalid in ([], ["farmer", "farmer"], ["unknown"], ["farmer", "chef"]):
                w.write(source / "active.json", invalid)
                with self.assertRaises(ValueError):
                    w.build(source, root / "invalid")

if __name__ == "__main__":
    unittest.main()
