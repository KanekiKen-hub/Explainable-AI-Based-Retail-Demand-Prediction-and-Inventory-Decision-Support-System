
import pandas as pd

# ============================================
# 1. LOAD THE DATASET
# ============================================

df = pd.read_csv("sales_data.csv")


# ============================================
# 2. BASIC DATA INSPECTION
# ============================================

print("Dataset Shape:")
print(df.shape)

print("\nColumn Names:")
print(df.columns)

print("\nDataset Information:")
df.info()

print("\nMissing Values:")
print(df.isnull().sum())

print("\nDuplicate Rows:")
print(df.duplicated().sum())

print("\nNumerical Summary:")
print(df.describe())


# ============================================
# 3. CONVERT DATE COLUMN
# ============================================

df['Date'] = pd.to_datetime(df['Date'])

print("\nDate Range:")
print("Earliest Date:", df['Date'].min())
print("Latest Date:", df['Date'].max())
print("Unique Dates:", df['Date'].nunique())


# ============================================
# 4. DATE FEATURE ENGINEERING
# ============================================

df['Year'] = df['Date'].dt.year

df['Month'] = df['Date'].dt.month

df['DayOfWeek'] = df['Date'].dt.dayofweek


# ============================================
# 5. EFFECTIVE PRICE
# ============================================

df['Effective Price'] = (
    df['Price'] * (1 - df['Discount'] / 100)
)


# ============================================
# 6. COMPETITIVE PRICE DIFFERENCE
# ============================================

df['Competitive Price Difference'] = (
    df['Effective Price'] - df['Competitor Pricing']
)


# ============================================
# 7. FESTIVAL PERIOD FEATURE
# ============================================

festival_dates = [

    # ----------------
    # 2022
    # ----------------

    '2022-01-14',  # Makar Sankranti / Pongal
    '2022-03-18',  # Holi
    '2022-10-05',  # Dussehra
    '2022-10-24',  # Diwali
    '2022-12-25',  # Christmas
    '2023-01-01',  # New Year


    # ----------------
    # 2023
    # ----------------

    '2023-01-14',  # Makar Sankranti / Pongal
    '2023-03-08',  # Holi
    '2023-10-24',  # Dussehra
    '2023-11-12',  # Diwali
    '2023-12-25',  # Christmas
    '2024-01-01',  # New Year


    # ----------------
    # 2024
    # ----------------

    '2024-01-15',  # Makar Sankranti / Pongal
]

festival_dates = pd.to_datetime(festival_dates)


# Create Festival_Period column
df['Festival_Period'] = 0


# Festival demand window:
# 7 days before → 3 days after

for festival in festival_dates:

    start_date = festival - pd.Timedelta(days=7)
    end_date = festival + pd.Timedelta(days=3)

    mask = (
        (df['Date'] >= start_date) &
        (df['Date'] <= end_date)
    )

    df.loc[mask, 'Festival_Period'] = 1


# ============================================
# 8. CHECK THE NEW FEATURES
# ============================================

print("\nNew Feature Preview:")

print(
    df[
        [
            'Date',
            'Year',
            'Month',
            'DayOfWeek',
            'Price',
            'Discount',
            'Effective Price',
            'Competitor Pricing',
            'Competitive Price Difference',
            'Festival_Period'
        ]
    ].head()
)


print("\nFestival Period Counts:")
print(df['Festival_Period'].value_counts())


print(
    df[
        [
            'Inventory Level',
            'Units Sold',
            'Units Ordered',
            'Demand'
        ]
    ].corr()
)

print(df[['Units Sold', 'Units Ordered', 'Demand']].head(10))

print(
    df[['Store ID', 'Region']]
    .drop_duplicates()
    .sort_values('Store ID')
)


print(
    df[['Product ID', 'Category']]
    .drop_duplicates()
    .sort_values('Product ID')
)

ml_df = df.copy()

ml_df = ml_df.drop(
    columns=[
        'Date',
        'Units Sold',
        'Units Ordered'
    ]
)

print("ML Dataset Shape:", ml_df.shape)

print("\nColumns:")
print(ml_df.columns)

print("\nFirst 5 rows:")
print(ml_df.head())


categorical_cols = [
    'Store ID',
    'Product ID',
    'Category',
    'Region',
    'Weather Condition',
    'Seasonality'
]

ml_df = pd.get_dummies(
    ml_df,
    columns=categorical_cols,
    dtype=int
)


print("ML Dataset Shape:", ml_df.shape)

print("\nData Types:")
print(ml_df.dtypes)

print("\nFirst 5 Rows:")
print(ml_df.head())

# Separate input features and target

X = ml_df.drop(columns=['Demand'])

y = ml_df['Demand']

print("X shape:", X.shape)
print("y shape:", y.shape)

print("Missing values in X:")
print(X.isnull().sum().sum())

print("\nMissing values in y:")
print(y.isnull().sum())

print("\nX data types:")
print(X.dtypes.value_counts())

print("\nDemand range:")
print("Minimum:", y.min())
print("Maximum:", y.max())

# ============================================
# 9. CREATE FINAL ML-READY DATASET
# ============================================

# Create a copy of the input features
final_ml_df = X.copy()

# Add the target column back
final_ml_df['Demand'] = y


# ============================================
# 10. FINAL DATASET CHECK
# ============================================

print("\nFinal ML-Ready Dataset Shape:")
print(final_ml_df.shape)

print("\nFinal ML-Ready Dataset Preview:")
print(final_ml_df.head())

print("\nFinal Missing Values:")
print(final_ml_df.isnull().sum().sum())


# ============================================
# 11. SAVE AS A NEW CSV FILE
# ============================================

final_ml_df.to_csv(
    'retail_demand_ml_ready.csv',
    index=False
)

print("\nML-ready dataset saved successfully!")
print("File name: retail_demand_ml_ready.csv")
