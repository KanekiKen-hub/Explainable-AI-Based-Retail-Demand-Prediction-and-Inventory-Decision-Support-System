import unittest

from pydantic import ValidationError

try:
    from ml.app import PredictionRequest
    from ml.validation_domain import TRAINING_DOMAIN
except ModuleNotFoundError:
    from app import PredictionRequest
    from validation_domain import TRAINING_DOMAIN


class PredictionRequestValidationTests(unittest.TestCase):
    def setUp(self):
        self.payload = {
            "storeId": "S001",
            "productId": "P0001",
            "category": "Electronics",
            "region": "North",
            "price": 15.75,
            "discount": 10,
            "promotion": True,
            "weatherCondition": "Sunny",
            "seasonality": "Winter",
            "inventoryLevel": 50,
            "competitorPricing": 16.205,
            "festivalPeriod": True,
            "epidemic": False,
            "forecastDate": "2023-08-31",
            "year": 2023,
            "month": 8,
            "dayOfWeek": 3,
        }

    def test_inclusive_training_boundaries_are_accepted(self):
        request = PredictionRequest(
            **{
                **self.payload,
                "price": TRAINING_DOMAIN["numericBounds"]["price"]["min"],
                "inventoryLevel": TRAINING_DOMAIN["numericBounds"]["inventoryLevel"]["max"],
            }
        )
        self.assertEqual(request.productId, "P0001")

    def test_extreme_values_and_inconsistent_product_metadata_are_rejected(self):
        for overrides in (
            {"price": 1e9},
            {"inventoryLevel": 2268},
            {"discount": True},
            {"category": "Groceries"},
            {"forecastDate": "2023-09-01", "year": 2023, "month": 9, "dayOfWeek": 4},
        ):
            with self.subTest(overrides=overrides):
                with self.assertRaises(ValidationError):
                    PredictionRequest(**{**self.payload, **overrides})

    def test_non_finite_numeric_values_are_rejected(self):
        for field in (
            "price",
            "discount",
            "inventoryLevel",
            "competitorPricing",
            "year",
            "month",
            "dayOfWeek",
        ):
            for invalid_value in (float("nan"), float("inf"), float("-inf")):
                with self.subTest(field=field, invalid_value=invalid_value):
                    with self.assertRaises(ValidationError) as caught:
                        PredictionRequest(
                            **{**self.payload, field: invalid_value}
                        )
                    message = str(caught.exception)
                    self.assertIn(field, message)
                    self.assertIn("finite", message)



if __name__ == "__main__":
    unittest.main()
