# School ERP System - Plugins Overview

## Four Standalone Plugins

This system includes four independent plugins that can be used by any application:

1. **WhatsApp Plugin** - Send WhatsApp messages via Cloud API
2. **Gmail/SES Plugin** - Send emails via AWS SES
3. **PhonePe Plugin** - Process payments via PhonePe Gateway
4. **RAG Chatbot Plugin** - AI-powered Q&A from PDF uploads

## Common Architecture

All three plugins share the same design principles:

### ✅ Standalone Services
- No database dependency
- Can run independently
- Easy to integrate with any system

### ✅ Environment-Based Configuration
- All credentials in `.env` files
- Separate test and production configs
- Validation on startup

### ✅ RESTful APIs
- Simple HTTP endpoints
- JSON request/response
- Standard error handling

### ✅ Test UI Included
- Built-in web interface for testing
- No additional tools needed
- Quick validation of setup

### ✅ TypeScript + Express
- Type-safe code
- Modern async/await
- Structured logging with Pino

### ✅ Comprehensive Documentation
- README for quick reference
- QUICK_START for fast setup
- TROUBLESHOOTING for common issues
- Test scripts included

## Plugin Comparison

| Feature | WhatsApp | Gmail/SES | PhonePe | RAG Chatbot |
|---------|----------|-----------|---------|-------------|
| **Purpose** | Messaging | Email | Payments | AI Q&A |
| **External API** | WhatsApp Cloud API | AWS SES | PhonePe Gateway | Gemini 2.5 Pro |
| **Main Use Case** | Notifications | Notifications | Fee Collection | Study Assistant |
| **Port** | 3000 | 4000 | 5000 | 4000 |
| **Test UI** | ✅ | ✅ | ✅ | ✅ |
| **Webhooks** | ✅ | ✅ | ✅ | ❌ |
| **Templates** | ✅ | ✅ | ❌ | ❌ |
| **Attachments** | ❌ | ✅ | ❌ | PDF Only |
| **Real-time Status** | ✅ | ✅ | ✅ | ✅ |

## Directory Structure

```
project-root/
├── whatsapp_plugin/          # WhatsApp messaging
│   ├── src/
│   ├── public/
│   ├── templates/
│   ├── .env.example
│   └── README.md
│
├── gmail_ses_plugin/         # Email service
│   ├── src/
│   ├── public/
│   ├── templates/
│   ├── .env.example
│   └── README.md
│
├── phonepe_plugin/           # Payment gateway
│   ├── src/
│   ├── public/
│   ├── .env.example
│   └── README.md
│
├── rag_chatbot_plugin/       # AI Q&A chatbot
│   ├── src/
│   ├── public/
│   ├── .env.example
│   ├── docker-compose.yml
│   └── README.md
│
└── doc/                      # Documentation
    ├── whatsapp_architecture.md
    ├── gmail_implementation.md
    ├── payment_architecture.md
    └── rag_chatbot_architecture_for_erp.md
```

## Quick Start - All Plugins

### 1. WhatsApp Plugin

```bash
cd whatsapp_plugin
npm install
copy .env.example .env
# Add WhatsApp credentials
npm run dev
# Open http://localhost:3000
```

### 2. Gmail/SES Plugin

```bash
cd gmail_ses_plugin
npm install
copy .env.example .env
# Add AWS SES credentials
npm run dev
# Open http://localhost:4000
```

### 3. PhonePe Plugin

```bash
cd phonepe_plugin
npm install
copy .env.testing.example .env
# Test credentials included
npm run dev
# Open http://localhost:5000
```

### 4. RAG Chatbot Plugin

```bash
cd rag_chatbot_plugin
# Start services
docker-compose up -d
# Install dependencies
npm install
pip install -r requirements.txt
# Start embedding service
python embedding_server.py &
# Configure and start
copy .env.example .env
# Add Gemini API key
npm run dev
# Open public/index.html
```

## API Endpoints Summary

### WhatsApp Plugin (Port 3000)

```
POST /api/whatsapp/send          # Send message
POST /api/whatsapp/webhook       # Receive status updates
GET  /api/whatsapp/templates     # List templates
GET  /health                     # Health check
```

### Gmail/SES Plugin (Port 4000)

```
POST /api/email/send             # Send email
POST /api/email/webhook          # Receive bounce/complaint
GET  /api/email/templates        # List templates
GET  /health                     # Health check
```

### PhonePe Plugin (Port 5000)

```
POST /api/phonepe/pay            # Initiate payment
POST /api/phonepe/callback       # Receive payment status
GET  /api/phonepe/status/:txnId  # Check payment status
GET  /health                     # Health check
```

### RAG Chatbot Plugin (Port 4000)

```
POST /api/upload                 # Upload PDF
GET  /api/upload/:id/status      # Check processing status
POST /api/query                  # Ask questions
GET  /api/conversations/:userId  # Get chat history
GET  /health                     # Health check
```

## Integration Examples

### Example 1: Send Notification + Collect Payment

```javascript
// 1. Send WhatsApp notification about fee due
await fetch('http://localhost:3000/api/whatsapp/send', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    to: '+919876543210',
    template: 'fee_reminder',
    variables: { studentName: 'John', amount: '1000' }
  })
});

// 2. Initiate payment
const payment = await fetch('http://localhost:5000/api/phonepe/pay', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ amount: 100000 }) // ₹1000
});

const { checkoutUrl } = await payment.json();

// 3. Redirect user to payment
window.location.href = checkoutUrl;

// 4. After payment, send confirmation email
await fetch('http://localhost:4000/api/email/send', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    to: 'parent@example.com',
    template: 'payment_receipt',
    variables: { amount: '1000', transactionId: 'TXN_123' }
  })
});
```

### Example 2: Multi-Channel Notification

```javascript
// Send same notification via both WhatsApp and Email
const notification = {
  studentName: 'John Doe',
  message: 'Exam scheduled for tomorrow'
};

// WhatsApp
await fetch('http://localhost:3000/api/whatsapp/send', {
  method: 'POST',
  body: JSON.stringify({
    to: '+919876543210',
    template: 'exam_reminder',
    variables: notification
  })
});

// Email
await fetch('http://localhost:4000/api/email/send', {
  method: 'POST',
  body: JSON.stringify({
    to: 'parent@example.com',
    template: 'exam_reminder',
    variables: notification
  })
});
```

## Use Cases

### WhatsApp Plugin
- Attendance alerts
- Fee reminders
- Exam notifications
- Emergency announcements
- Parent-teacher meeting reminders

### Gmail/SES Plugin
- Welcome emails
- Password resets
- Report cards
- Newsletters
- Detailed notifications with attachments

### PhonePe Plugin
- Fee collection
- Admission fees
- Event registrations
- Book purchases
- Any payment processing

### RAG Chatbot Plugin
- Study assistance from uploaded PDFs
- Answer questions about course materials
- Citation-backed responses
- Multi-tenant student/class isolation
- Teacher access to class-wide content

## Environment Setup

### Development
All three plugins can run simultaneously on different ports:
- WhatsApp: `http://localhost:3000`
- Gmail/SES: `http://localhost:4000`
- PhonePe: `http://localhost:5000`

### Production
Deploy each plugin independently:
- As separate microservices
- On different servers
- With load balancers
- Behind API gateway

## Security Considerations

### All Plugins
- ✅ Environment variables for secrets
- ✅ No hardcoded credentials
- ✅ Server-side only operations
- ✅ Request validation
- ✅ Error handling
- ✅ Structured logging

### WhatsApp Plugin
- ✅ Webhook signature verification
- ✅ Token-based authentication

### Gmail/SES Plugin
- ✅ AWS IAM credentials
- ✅ SES sandbox/production modes
- ✅ Bounce/complaint handling

### PhonePe Plugin
- ✅ SHA256 signature verification
- ✅ HTTPS required in production
- ✅ Callback validation

## Testing

### WhatsApp Plugin
```powershell
cd whatsapp_plugin
.\test-credentials.ps1
.\test-attendance-alert.ps1
```

### Gmail/SES Plugin
```bash
cd gmail_ses_plugin
# Use test UI at http://localhost:4000
```

### PhonePe Plugin
```powershell
cd phonepe_plugin
.\test-payment.ps1
```

## Monitoring

All plugins use Pino logger with structured logging:

```typescript
// Logs include:
- Request/response details
- Error traces
- Performance metrics
- External API calls
- Status updates
```

View logs in development:
```bash
npm run dev
# Logs appear with pretty formatting
```

## Deployment Checklist

### For Each Plugin

- [ ] Install dependencies: `npm install`
- [ ] Configure `.env` with production credentials
- [ ] Build: `npm run build`
- [ ] Test endpoints
- [ ] Set up monitoring
- [ ] Configure logging
- [ ] Set up alerts
- [ ] Document API endpoints
- [ ] Test error scenarios
- [ ] Verify security settings

## Integration Patterns

### Pattern 1: Direct HTTP Calls
Your application calls plugin APIs directly via HTTP.

**Pros:** Simple, no dependencies
**Cons:** Network overhead

### Pattern 2: Message Queue
Use a queue (SQS, RabbitMQ) between your app and plugins.

**Pros:** Async, reliable, scalable
**Cons:** More complex setup

### Pattern 3: Event-Driven
Plugins listen to events from your system.

**Pros:** Decoupled, flexible
**Cons:** Requires event bus

### Pattern 4: API Gateway
All plugins behind a single gateway.

**Pros:** Unified interface, rate limiting
**Cons:** Single point of failure

## Troubleshooting

### Common Issues

1. **Port conflicts** - Change PORT in `.env`
2. **Missing credentials** - Check `.env` file
3. **Network errors** - Verify external API access
4. **Callback issues** - Use ngrok for local testing

### Debug Mode

Enable debug logging in all plugins:
```env
LOG_LEVEL=debug
```

### Health Checks

```bash
# WhatsApp
curl http://localhost:3000/health

# Gmail/SES
curl http://localhost:4000/health

# PhonePe
curl http://localhost:5000/health
```

## Documentation

### WhatsApp Plugin
- `whatsapp_plugin/README.md`
- `whatsapp_plugin/QUICK_START.md`
- `whatsapp_plugin/TROUBLESHOOTING.md`
- `doc/whatsapp_architecture.md`

### Gmail/SES Plugin
- `gmail_ses_plugin/README.md`
- `doc/gmail_implementation.md`

### PhonePe Plugin
- `phonepe_plugin/README.md`
- `phonepe_plugin/QUICK_START.md`
- `phonepe_plugin/SETUP_GUIDE.md`
- `phonepe_plugin/TROUBLESHOOTING.md`
- `payment_architecture.md`

## Future Enhancements

### Possible Additions
- SMS plugin (Twilio, AWS SNS)
- Push notification plugin (Firebase)
- Slack/Teams integration
- Payment gateway alternatives (Razorpay, Stripe)
- Analytics dashboard
- Rate limiting
- Caching layer
- Webhook retry mechanism

## Support

For issues with specific plugins, see their respective TROUBLESHOOTING.md files.

For general questions:
- Check plugin documentation
- Review architecture documents
- Test with provided scripts
- Verify environment configuration

## Conclusion

These three plugins provide a complete communication and payment infrastructure:

- **WhatsApp** - Fast, direct messaging
- **Gmail/SES** - Professional email communication
- **PhonePe** - Secure payment processing

All designed to be:
- ✅ Easy to use
- ✅ Easy to integrate
- ✅ Easy to maintain
- ✅ Production-ready
- ✅ Well-documented

Start with one plugin, test it, then add others as needed!
