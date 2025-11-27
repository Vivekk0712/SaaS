# PhonePe Payment Plugin - Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                     PhonePe Payment Plugin                       │
│                         (Standalone)                             │
└─────────────────────────────────────────────────────────────────┘

┌──────────────┐         ┌──────────────┐         ┌──────────────┐
│              │         │              │         │              │
│   Browser    │◄───────►│   Express    │◄───────►│   PhonePe    │
│   (Client)   │         │   Server     │         │     API      │
│              │         │              │         │              │
└──────────────┘         └──────────────┘         └──────────────┘
       │                        │                        │
       │                        │                        │
       │                        ▼                        │
       │                 ┌──────────────┐               │
       │                 │              │               │
       │                 │  Checksum    │               │
       │                 │  Generator   │               │
       │                 │              │               │
       │                 └──────────────┘               │
       │                                                 │
       └─────────────────────────────────────────────────┘
                    Redirect & Callback Flow
```

## Component Architecture

```
phonepe_plugin/
│
├── src/
│   ├── config/                 # Configuration Layer
│   │   ├── env.ts             # Environment validation (Zod)
│   │   └── logger.ts          # Structured logging (Pino)
│   │
│   ├── domain/                # Domain Layer
│   │   └── payment.types.ts   # Types, interfaces, schemas
│   │
│   ├── services/              # Business Logic Layer
│   │   └── phonepe.service.ts # PhonePe integration logic
│   │
│   ├── utils/                 # Utility Layer
│   │   └── checksum.ts        # Cryptographic functions
│   │
│   ├── routes/                # API Layer
│   │   └── phonepe.routes.ts  # Express routes
│   │
│   └── index.ts               # Application Entry Point
│
└── public/                    # Presentation Layer
    └── index.html             # Test UI
```

## Data Flow

### 1. Payment Initiation Flow

```
┌─────────┐
│ Client  │
└────┬────┘
     │ 1. POST /api/phonepe/pay
     │    { amount: 100 }
     ▼
┌─────────────────┐
│ phonepe.routes  │
└────┬────────────┘
     │ 2. Validate request (Zod)
     ▼
┌─────────────────┐
│ phonepe.service │
└────┬────────────┘
     │ 3. Generate transaction ID
     │ 4. Create payload
     ▼
┌─────────────────┐
│ checksum.ts     │
└────┬────────────┘
     │ 5. Generate SHA256 signature
     ▼
┌─────────────────┐
│ PhonePe API     │
└────┬────────────┘
     │ 6. Return checkout URL
     ▼
┌─────────┐
│ Client  │ 7. Redirect to PhonePe
└─────────┘
```

### 2. Payment Callback Flow

```
┌─────────────┐
│ PhonePe API │
└──────┬──────┘
       │ 1. POST /api/phonepe/callback
       │    X-VERIFY: signature
       │    response: base64_payload
       ▼
┌─────────────────┐
│ phonepe.routes  │
└────┬────────────┘
     │ 2. Extract signature & payload
     ▼
┌─────────────────┐
│ checksum.ts     │
└────┬────────────┘
     │ 3. Verify signature
     ▼
┌─────────────────┐
│ phonepe.routes  │
└────┬────────────┘
     │ 4. Decode payload
     │ 5. Extract transaction ID
     ▼
┌─────────┐
│ Client  │ 6. Redirect to status page
└─────────┘
```

### 3. Status Check Flow

```
┌─────────┐
│ Client  │
└────┬────┘
     │ 1. GET /api/phonepe/status/:txnId
     ▼
┌─────────────────┐
│ phonepe.routes  │
└────┬────────────┘
     │ 2. Extract transaction ID
     ▼
┌─────────────────┐
│ phonepe.service │
└────┬────────────┘
     │ 3. Generate checksum
     ▼
┌─────────────────┐
│ PhonePe API     │
└────┬────────────┘
     │ 4. Return payment status
     ▼
┌─────────────────┐
│ phonepe.service │
└────┬────────────┘
     │ 5. Transform response
     ▼
┌─────────┐
│ Client  │ 6. Display status
└─────────┘
```

## Security Architecture

### Signature Generation

```
Input:
├── base64_payload
├── endpoint (e.g., "/pg/v1/pay")
└── salt_key (from env)

Process:
1. Concatenate: base64_payload + endpoint + salt_key
2. Hash: SHA256(concatenated_string)
3. Format: hash + "###" + salt_index

Output:
└── X-VERIFY header: "abc123...###1"
```

### Signature Verification

```
Input:
├── base64_response (from PhonePe)
├── received_checksum (X-VERIFY header)
└── salt_key (from env)

Process:
1. Concatenate: base64_response + salt_key
2. Hash: SHA256(concatenated_string)
3. Format: hash + "###" + salt_index
4. Compare: expected_checksum === received_checksum

Output:
└── Boolean: true/false
```

## State Management

### Stateless Design

```
┌─────────────────────────────────────────┐
│         No Database Required            │
├─────────────────────────────────────────┤
│                                         │
│  Transaction State: Managed by PhonePe  │
│                                         │
│  Plugin Role: API Gateway               │
│  - Initiate payments                    │
│  - Verify callbacks                     │
│  - Query status                         │
│                                         │
│  Storage: External system's             │
│           responsibility                │
│                                         │
└─────────────────────────────────────────┘
```

### Transaction Lifecycle

```
┌──────────┐
│ CREATED  │ ← Plugin generates transaction ID
└────┬─────┘
     │
     ▼
┌──────────┐
│ PENDING  │ ← User redirected to PhonePe
└────┬─────┘
     │
     ├─────────┐
     │         │
     ▼         ▼
┌──────────┐ ┌──────────┐
│ SUCCESS  │ │ FAILURE  │ ← PhonePe processes payment
└──────────┘ └──────────┘
```

## API Contract

### Request/Response Schemas

```typescript
// Payment Request
{
  amount: number,              // Required, in paise
  merchantTransactionId?: string  // Optional, auto-generated if not provided
}

// Payment Response
{
  success: boolean,
  checkoutUrl: string,
  transactionId: string
}

// Status Response
{
  success: boolean,
  status: "SUCCESS" | "FAILURE" | "PENDING",
  transactionId: string,
  amount: number,
  message?: string
}
```

## Error Handling

```
┌─────────────────┐
│ Request Arrives │
└────┬────────────┘
     │
     ▼
┌─────────────────┐
│ Zod Validation  │
└────┬────────────┘
     │
     ├─── Invalid ──► 400 Bad Request
     │
     ▼ Valid
┌─────────────────┐
│ Business Logic  │
└────┬────────────┘
     │
     ├─── Error ────► 500 Internal Error
     │
     ▼ Success
┌─────────────────┐
│ Return Response │
└─────────────────┘
```

## Logging Strategy

```
┌──────────────────────────────────────┐
│         Structured Logging           │
├──────────────────────────────────────┤
│                                      │
│  Level: info, warn, error, debug     │
│                                      │
│  Format: JSON (production)           │
│          Pretty (development)        │
│                                      │
│  Includes:                           │
│  - Transaction ID                    │
│  - Timestamp                         │
│  - Request/Response                  │
│  - Error traces                      │
│  - Performance metrics               │
│                                      │
└──────────────────────────────────────┘
```

## Deployment Architecture

### Single Instance

```
┌─────────────────────────────────────┐
│         Load Balancer               │
└────────────┬────────────────────────┘
             │
             ▼
┌─────────────────────────────────────┐
│      PhonePe Plugin Instance        │
│                                     │
│  ┌──────────────────────────────┐  │
│  │   Express Server (Port 5000) │  │
│  └──────────────────────────────┘  │
│                                     │
│  ┌──────────────────────────────┐  │
│  │   Environment Variables      │  │
│  └──────────────────────────────┘  │
└─────────────────────────────────────┘
```

### Multiple Instances (Scaled)

```
┌─────────────────────────────────────┐
│         Load Balancer               │
└──┬──────────┬──────────┬────────────┘
   │          │          │
   ▼          ▼          ▼
┌──────┐  ┌──────┐  ┌──────┐
│ Inst │  │ Inst │  │ Inst │
│  1   │  │  2   │  │  3   │
└──────┘  └──────┘  └──────┘
   │          │          │
   └──────────┴──────────┘
              │
              ▼
      ┌──────────────┐
      │  PhonePe API │
      └──────────────┘
```

## Integration Patterns

### Pattern 1: Synchronous

```
Client ──► Plugin ──► PhonePe ──► Plugin ──► Client
         (HTTP)     (HTTP)      (HTTP)
```

### Pattern 2: Asynchronous

```
Client ──► Plugin ──► Queue ──► Worker ──► PhonePe
         (HTTP)     (SQS)     (Poll)    (HTTP)
                                  │
                                  ▼
Client ◄── Webhook ◄────────── PhonePe
         (HTTP)
```

## Technology Stack

```
┌─────────────────────────────────────┐
│         Application Layer           │
│  - Express.js (Web Framework)       │
│  - TypeScript (Type Safety)         │
└─────────────────────────────────────┘
                 │
┌─────────────────────────────────────┐
│         Business Layer              │
│  - Zod (Validation)                 │
│  - Axios (HTTP Client)              │
│  - UUID (ID Generation)             │
└─────────────────────────────────────┘
                 │
┌─────────────────────────────────────┐
│         Infrastructure Layer        │
│  - Node.js 20+ (Runtime)            │
│  - Pino (Logging)                   │
│  - Crypto (Hashing)                 │
└─────────────────────────────────────┘
```

## Performance Considerations

### Bottlenecks

1. **External API Calls** - PhonePe API response time
2. **Signature Generation** - SHA256 computation (minimal)
3. **Network Latency** - Internet connection

### Optimizations

1. **Stateless Design** - Horizontal scaling
2. **Async Operations** - Non-blocking I/O
3. **Connection Pooling** - Axios keep-alive
4. **Minimal Dependencies** - Fast startup

## Scalability

```
Requests/Second: ~1000 (single instance)
Latency: ~200ms (depends on PhonePe API)
Memory: ~50MB per instance
CPU: Minimal (I/O bound)

Scaling Strategy:
- Horizontal: Add more instances
- Vertical: Not recommended (I/O bound)
- Caching: Not applicable (stateless)
```

## Monitoring Points

```
1. Health Endpoint
   GET /health
   
2. Request Metrics
   - Total requests
   - Success rate
   - Error rate
   - Response time
   
3. Business Metrics
   - Payments initiated
   - Payments completed
   - Payments failed
   - Average amount
   
4. External API
   - PhonePe API latency
   - PhonePe API errors
   - Callback delays
```

## Disaster Recovery

### Failure Scenarios

1. **Plugin Down** - Load balancer routes to healthy instances
2. **PhonePe API Down** - Return error, retry later
3. **Network Issues** - Timeout, return error
4. **Invalid Signature** - Reject callback, log incident

### Recovery Strategies

1. **Idempotency** - Same transaction ID = same result
2. **Status Polling** - Can always check payment status
3. **Logging** - All operations logged for audit
4. **No State Loss** - Stateless design prevents data loss

## Conclusion

This architecture provides:

- ✅ **Simplicity** - Minimal components
- ✅ **Security** - Signature verification
- ✅ **Scalability** - Stateless design
- ✅ **Reliability** - No database dependency
- ✅ **Maintainability** - Clean separation of concerns
- ✅ **Testability** - Easy to test each layer
- ✅ **Portability** - Can run anywhere
