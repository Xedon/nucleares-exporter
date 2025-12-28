# Simulator Debug Logging Design

**Date:** 2025-12-28

## Goal

Add comprehensive debug logging to the simulator fetch operations to diagnose connectivity issues, timeouts, HTTP 500 responses, and validation failures.

## Problem

Currently, the simulator client (`app/simulator/client.ts`) has no logging. When issues occur (timeouts, network failures, validation errors), there's no visibility into what's happening. This makes troubleshooting intermittent connectivity problems difficult.

## Solution

Add detailed structured logging throughout the fetch operation using dependency injection to pass the logger from server context down to the client.

## Architecture

### Logger Flow (Dependency Injection)

```
main.ts (creates logger)
  ↓
server.ts (receives logger)
  ↓
handlers.ts (receives logger, passes to client)
  ↓
client.ts (receives logger, logs operations)
```

### Function Signature Changes

**client.ts:**

```typescript
export async function fetchBatchData(
  apiUrl: string,
  timeout: number,
  logger: Logger, // NEW
): Promise<
  Result<BatchResponse, NetworkError | ValidationError | TimeoutError>
>;
```

**handlers.ts:**

```typescript
export async function handleMetrics(
  config: Config,
  logger: Logger, // Already exists, now passed to fetchBatchData
): Promise<Response>;

export async function handleHealth(
  config: Config,
  logger: Logger, // Already exists, now passed to fetchBatchData
): Promise<Response>;
```

## Logging Specification

### Log Levels

- **debug**: Detailed execution trace (request start, response details, timing, validation)
- **warn**: HTTP 500 responses that are being processed anyway
- **error**: Fatal errors (timeout, network failure, validation failure)

### Structured Fields

All simulator fetch logs include:

- `operation: "simulator_fetch"` - Groups related log entries
- Additional context-specific fields (see below)

### Log Points

#### 1. Request Start (debug)

```typescript
logger.debug(
  {
    url: url.toString(),
    timeout,
    operation: "simulator_fetch",
  },
  "Starting simulator API request",
);
```

**Fields:**

- `url`: Full request URL with query parameters
- `timeout`: Configured timeout in milliseconds
- `operation`: "simulator_fetch"

#### 2. Response Received (debug)

```typescript
const startTime = performance.now();
// ... fetch ...
const duration = performance.now() - startTime;

logger.debug(
  {
    httpStatus: response.status,
    statusText: response.statusText,
    durationMs: Math.round(duration),
    operation: "simulator_fetch",
  },
  "Received simulator API response",
);
```

**Fields:**

- `httpStatus`: HTTP status code (200, 500, etc.)
- `statusText`: HTTP status text ("OK", "Internal Server Error")
- `durationMs`: Request duration in milliseconds (rounded)
- `operation`: "simulator_fetch"

#### 3. HTTP 500 Warning (warn)

```typescript
if (response.status === 500) {
  logger.warn(
    {
      httpStatus: 500,
      operation: "simulator_fetch",
    },
    "Simulator returned HTTP 500, attempting to parse response anyway",
  );
}
```

**Context:** The simulator API returns HTTP 500 even with valid data. This warning documents that behavior.

#### 4. Validation Success (debug)

```typescript
logger.debug(
  {
    recordCount: validated.data.length,
    operation: "simulator_fetch",
  },
  "Simulator data validated successfully",
);
```

**Fields:**

- `recordCount`: Number of records in validated response
- `operation`: "simulator_fetch"

#### 5. Timeout Error (error)

```typescript
logger.error(
  {
    timeout,
    operation: "simulator_fetch",
  },
  `Simulator request timed out after ${timeout}ms`,
);
```

**Fields:**

- `timeout`: Configured timeout value
- `operation`: "simulator_fetch"

#### 6. Network Error (error)

```typescript
logger.error(
  {
    error: error.message,
    cause: error.cause,
    operation: "simulator_fetch",
  },
  "Simulator request failed with network error",
);
```

**Fields:**

- `error`: Error message
- `cause`: Underlying error cause (if available)
- `operation`: "simulator_fetch"

#### 7. JSON Parse Failure (error)

```typescript
logger.error(
  {
    httpStatus: response.status,
    statusText: response.statusText,
    operation: "simulator_fetch",
  },
  "Failed to parse simulator response as JSON",
);
```

**Fields:**

- `httpStatus`: HTTP status that led to parse attempt
- `statusText`: HTTP status text
- `operation`: "simulator_fetch"

#### 8. Validation Error (error)

```typescript
logger.error(
  {
    validationErrors: validated.error.errors.slice(0, 3), // First 3 errors
    operation: "simulator_fetch",
  },
  "Simulator response failed validation",
);
```

**Fields:**

- `validationErrors`: Array of first 3 validation errors (to avoid log spam)
- `operation`: "simulator_fetch"

## Example Log Output

**Successful request (LOG_LEVEL=debug):**

```json
{"level":20,"time":1703779200000,"operation":"simulator_fetch","url":"http://simulator:8080?variable=WEBSERVER_BATCH_GET","timeout":5000,"msg":"Starting simulator API request"}
{"level":20,"time":1703779200120,"operation":"simulator_fetch","httpStatus":500,"statusText":"Internal Server Error","durationMs":120,"msg":"Received simulator API response"}
{"level":30,"time":1703779200120,"operation":"simulator_fetch","httpStatus":500,"msg":"Simulator returned HTTP 500, attempting to parse response anyway"}
{"level":20,"time":1703779200125,"operation":"simulator_fetch","recordCount":42,"msg":"Simulator data validated successfully"}
```

**Timeout (LOG_LEVEL=info):**

```json
{
  "level": 50,
  "time": 1703779205000,
  "operation": "simulator_fetch",
  "timeout": 5000,
  "msg": "Simulator request timed out after 5000ms"
}
```

## Testing Strategy

### Unit Tests

1. **Logger mock verification** - Verify correct log calls with expected fields
2. **All error paths** - Timeout, network error, parse failure, validation error
3. **Success path** - Verify debug logs for successful requests
4. **HTTP 500 handling** - Verify warn log for HTTP 500 with valid data

### Integration Tests

1. **End-to-end logging** - Verify logs appear in actual requests to simulator
2. **Log level filtering** - Verify debug logs only appear when LOG_LEVEL=debug

## Implementation Checklist

- [ ] Update `fetchBatchData()` signature to accept `logger` parameter
- [ ] Update `handleMetrics()` to pass logger to `fetchBatchData()`
- [ ] Update `handleHealth()` to pass logger to `fetchBatchData()`
- [ ] Add request start debug log
- [ ] Add timing measurement with `performance.now()`
- [ ] Add response received debug log
- [ ] Add HTTP 500 warning log
- [ ] Add validation success debug log
- [ ] Add timeout error log
- [ ] Add network error log
- [ ] Add JSON parse failure error log
- [ ] Add validation error log
- [ ] Update unit tests for logger parameter
- [ ] Add unit tests for all log points
- [ ] Update integration tests if needed
- [ ] Test with LOG_LEVEL=debug
- [ ] Test with LOG_LEVEL=info (verify only errors appear)

## Benefits

1. **Troubleshooting**: Complete visibility into simulator connectivity issues
2. **Performance monitoring**: Request duration tracking
3. **Error diagnosis**: Detailed error context for timeouts, network failures, validation errors
4. **Production safety**: Debug logs only appear when LOG_LEVEL=debug, keeping production logs clean
5. **Correlation**: `operation` field allows grouping related log entries

## Trade-offs

**Pros:**

- Comprehensive diagnostics for simulator connectivity
- Follows existing structured logging patterns
- Dependency injection maintains testability
- Log level control prevents production log spam

**Cons:**

- Adds ~8 log statements to critical path (minimal performance impact at info level)
- Logger parameter adds slight complexity to function signatures
- Debug level logs increase log volume when enabled

## Future Enhancements

- Add request ID tracking for correlating logs across multiple requests
- Add retry logic with logging for transient failures
- Add metrics (histogram) for request duration
