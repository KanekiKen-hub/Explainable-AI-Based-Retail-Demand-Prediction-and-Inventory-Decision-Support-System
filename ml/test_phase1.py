import math
import unittest

try:
    from ml.predict import DemandPredictor
except ModuleNotFoundError:
    from predict import DemandPredictor


class PhaseOneMLTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.predictor = DemandPredictor()
        cls.base = {
            "storeId": "S001",
            "category": "Electronics",
            "region": "North",
            "price": 15.75,
            "discount": 10,
            "promotion": True,
            "weatherCondition": "Sunny",
            "seasonality": "Winter",
            "festivalPeriod": True,
            "inventoryLevel": 50,
            "competitorPricing": 16.205,
            "epidemic": False,
            "forecastDate": "2023-08-31",
            "year": 2023,
            "month": 8,
            "dayOfWeek": 3,
        }

    def test_unknown_store_is_rejected(self):
        data = {**self.base, "productId": "P0001", "storeId": "S999"}
        with self.assertRaisesRegex(ValueError, "Unsupported storeId"):
            self.predictor.predict_with_explanation(data)

    def test_unknown_category_is_rejected(self):
        data = {**self.base, "productId": "P0001", "category": "Unknown"}
        with self.assertRaisesRegex(ValueError, "Unsupported category"):
            self.predictor.predict_with_explanation(data)

    def test_unsupported_product_and_catalog_category_pair_are_rejected(self):
        with self.assertRaisesRegex(ValueError, "Unsupported productId"):
            self.predictor.predict_with_explanation({**self.base, "productId": "P9999"})
        with self.assertRaisesRegex(ValueError, "inconsistent with catalog product"):
            self.predictor.predict_with_explanation(
                {**self.base, "productId": "P0001", "category": "Groceries"}
            )

    def test_negative_inventory_is_rejected(self):
        data = {**self.base, "productId": "P0001", "inventoryLevel": -1}
        with self.assertRaisesRegex(ValueError, "inventoryLevel"):
            self.predictor.predict_with_explanation(data)

    def test_training_domain_boundary_is_accepted(self):
        data = {
            **self.base,
            "productId": "P0001",
            "price": 4.74,
            "discount": 0,
            "competitorPricing": 16.205,
            "inventoryLevel": 2267,
        }
        frame = self.predictor.preprocess_input(data)
        self.assertEqual(float(frame["Price"].iloc[0]), 4.74)
        self.assertEqual(float(frame["Inventory Level"].iloc[0]), 2267.0)

    def test_extreme_price_and_date_mismatch_are_rejected(self):
        with self.assertRaisesRegex(ValueError, "price must be between"):
            self.predictor.preprocess_input({**self.base, "productId": "P0001", "price": 1e9})
        with self.assertRaisesRegex(ValueError, "must match forecastDate"):
            self.predictor.preprocess_input({**self.base, "productId": "P0001", "year": 2022})

    def test_catalog_product_category_mismatch_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "inconsistent with catalog product"):
            self.predictor.preprocess_input(
                {**self.base, "productId": "P0001", "category": "Groceries"}
            )

    def test_two_products_reach_distinct_feature_rows(self):
        first = self.predictor.preprocess_input({**self.base, "productId": "P0001"})
        second = self.predictor.preprocess_input({**self.base, "productId": "P0002"})
        self.assertEqual(float(first["Product ID_P0001"].iloc[0]), 1.0)
        self.assertEqual(float(second["Product ID_P0002"].iloc[0]), 1.0)
        self.assertEqual(float(first["Product ID_P0002"].iloc[0]), 0.0)

    def test_shap_additivity_and_finite_values(self):
        result = self.predictor.predict_with_explanation(
            {**self.base, "productId": "P0001"}
        )
        contributions = result["explanation"]["features"]
        self.assertEqual(len(contributions), 54)
        self.assertTrue(all(math.isfinite(float(item["shapValue"])) for item in contributions))
        reconstructed = result["explanation"]["baseValue"] + sum(
            float(item["shapValue"]) for item in contributions
        )
        self.assertLess(
            abs(reconstructed - result["predictedDemand"]),
            0.01,
        )

    def test_shap_explanation_keeps_requested_product_feature(self):
        result = self.predictor.predict_with_explanation(
            {**self.base, "productId": "P0002"}
        )
        features = {
            item["feature"]: item["featureValue"]
            for item in result["explanation"]["features"]
        }
        self.assertEqual(features["Product ID_P0002"], 1.0)
        self.assertEqual(features["Product ID_P0001"], 0.0)


if __name__ == "__main__":
    unittest.main()
