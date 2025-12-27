# Simulator API Exploration

## Endpoint: WEBSERVER_BATCH_GET

**URL:** `http://172.17.0.1:8080/?variable=WEBSERVER_BATCH_GET`

**Method:** GET

**Response Structure:**

The API returns a JSON object with the following structure:

```json
{
  "values": {
    "VARIABLE_NAME_1": value1,
    "VARIABLE_NAME_2": value2,
    ...
  }
}
```

## Key Observations

1. **Nested Structure:** All variables are nested under a `values` key
2. **Data Types:** Values are mixed types:
   - Strings: `"V 2.2.25.203"`, `"14:08"`, `""`
   - Numbers: `1`, `17.85`, `0.0`
   - Booleans: `true`, `false`
3. **Empty Strings:** `ALARMS_ACTIVE` can be an empty string
4. **Variable Count:** Approximately 436 variables expected

## Example Response (First Few Variables)

```json
{
  "values": {
    "GAME_VERSION": "V 2.2.25.203",
    "GAME_DIFFICULTY": 1,
    "TIME": "14:08",
    "TIME_STAMP": 848,
    "TIME_DAY": 0,
    "ALARMS_ACTIVE": "",
    "CORE_TEMP": 17.85,
    "CORE_TEMP_OPERATIVE": 0.0,
    "CORE_TEMP_MAX": 550,
    "CORE_TEMP_MIN": 55.0,
    "CORE_TEMP_RESIDUAL": true,
    "CORE_PRESSURE": 1.0,
    "CORE_PRESSURE_MAX": 320.0,
    "CORE_PRESSURE_OPERATIVE": 160.0,
    "CORE_INTEGRITY": 100.0,
    "CORE_WEAR": 0.0,
    "CORE_STATE": 0,
    "CORE_STATE_CRITICALITY": -5.0,
    "CORE_CRITICAL_MASS_REACHED": false
  }
}
```

## Schema Implications

For Zod schema, we need to:

1. Parse the outer `values` object
2. Handle all three data types (string, number, boolean)
3. Convert all values to strings initially, then parse to appropriate types during metric conversion
4. Handle empty strings as valid values
