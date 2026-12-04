import unittest

import pandas as pd

try:
    from ml.generate_learning_curves import split_learning_data
except ModuleNotFoundError:
    from generate_learning_curves import split_learning_data


class LearningCurveDateSplitTests(unittest.TestCase):
    def test_partitions_keep_each_date_together_and_leave_final_dates_untouched(self):
        dates = pd.Series(
            pd.date_range("2024-01-01", periods=10).repeat(2)
        )
        data = pd.DataFrame({
            "feature": range(20),
            "Demand": range(20),
        })

        fitting, validation, metadata = split_learning_data(
            data,
            dates,
            training_fraction=0.8,
            validation_fraction=0.25,
        )

        self.assertEqual(fitting["_ForecastDate"].nunique(), 6)
        self.assertEqual(validation["_ForecastDate"].nunique(), 2)
        self.assertEqual(len(fitting), 12)
        self.assertEqual(len(validation), 4)
        self.assertLess(fitting["_ForecastDate"].max(), validation["_ForecastDate"].min())
        self.assertEqual(
            set(fitting["_ForecastDate"]).intersection(validation["_ForecastDate"]),
            set(),
        )
        self.assertNotIn(pd.Timestamp("2024-01-09"), set(fitting["_ForecastDate"]))
        self.assertNotIn(pd.Timestamp("2024-01-09"), set(validation["_ForecastDate"]))
        self.assertEqual(metadata["HeldOutTestDates"], 2)
        self.assertEqual(metadata["HeldOutTestStartDate"], "2024-01-09")


if __name__ == "__main__":
    unittest.main()
