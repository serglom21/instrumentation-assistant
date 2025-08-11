# Sentry Custom Instrumentation Assistant

An AI-powered tool to help developers create custom Sentry instrumentation for their applications. This tool analyzes your code and provides intelligent suggestions for adding Sentry spans, custom attributes, and monitoring capabilities.

## Features

- **AI-Powered Code Analysis**: In-house AI engine analyzes your code to identify instrumentation opportunities
- **Multi-Language Support**: JavaScript, TypeScript, Python, Java, Swift, and Go
- **Custom Span Generation**: Generate meaningful spans with appropriate operations and attributes
- **Business Context Awareness**: Understands business logic to suggest relevant attributes
- **Best Practices**: Built-in knowledge of Sentry instrumentation best practices
- **Interactive Examples**: Comprehensive examples for different use cases and languages

## Architecture

### Backend (Node.js)
- **In-house AI Service**: Custom code analysis and instrumentation generation (no external AI dependencies)
- **Template Service**: Language-specific templates and patterns
- **Code Analyzer**: Analyzes code structure, complexity, and identifies patterns
- **Instrumentation Engine**: Generates contextual instrumentation recommendations

### Frontend (React TypeScript)
- **Interactive Workspace**: Code input, analysis, and instrumentation generation
- **Examples Gallery**: Real-world examples across languages and use cases
- **Code Editor**: Syntax-highlighted code editing with copy/download functionality
- **Results Visualization**: Side-by-side comparison of template-based and AI-enhanced results

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd sentry-custom-instrumentation-tool
```

2. Install dependencies:
```bash
npm run install-all
```

3. Create environment configuration:
```bash
cp env.example .env
# Edit .env with your configuration
```

4. Start the development servers:
```bash
npm run dev
```

This will start:
- Backend API server on http://localhost:5000
- Frontend development server on http://localhost:3000

### Production Build

```bash
npm run build
npm start
```

## Usage

### 1. Code Analysis

1. Select your programming language
2. Describe what you want to monitor (e.g., "checkout process performance")
3. Paste your code into the editor
4. Click "Analyze Code" to get AI-powered suggestions

### 2. Generate Instrumentation

1. Review the analysis results and identified opportunities
2. Select an instrumentation opportunity
3. Customize span names, operations, and attributes
4. Generate the instrumentation code

### 3. Implementation

1. Copy the generated code (template-based or AI-enhanced)
2. Add the Sentry SDK imports to your project
3. Replace your original code with the instrumented version
4. Test in your development environment

## API Endpoints

### Analysis Endpoints
- `POST /api/instrumentation/analyze` - Analyze code for instrumentation opportunities
- `POST /api/instrumentation/generate` - Generate specific instrumentation code
- `GET /api/instrumentation/templates/:language` - Get language-specific templates
- `GET /api/instrumentation/examples` - Get instrumentation examples

### Validation Endpoints
- `POST /api/analysis/validate` - Validate code syntax and structure
- `GET /api/analysis/patterns/:language` - Get language patterns and best practices

## Supported Languages

### JavaScript/TypeScript
- ES6+ syntax support
- Async/await patterns
- React/Node.js specific patterns
- Proper import statements

### Python
- Function and class analysis
- Context manager patterns
- Django/Flask specific optimizations
- Exception handling

### Java
- Method analysis
- Spring Boot patterns
- Exception handling
- CompletableFuture support

### Swift
- Function and class analysis
- iOS/macOS patterns
- Error handling with do-catch
- Async/await support

### Go
- Function analysis
- Context propagation
- Error handling patterns
- Goroutine support

## Use Cases

### E-commerce
- Checkout process monitoring
- Payment validation tracking
- Order management instrumentation
- Cart operations

### API Services
- External service calls
- Database operations
- Authentication flows
- Rate limiting monitoring

### User Interactions
- Login/logout flows
- Form submissions
- File uploads
- Search operations

### Background Processing
- Queue operations
- Batch processing
- Data transformations
- Scheduled tasks

## Best Practices

### Span Naming
- Use descriptive, hierarchical names (e.g., `checkout.process_payment`)
- Include business context when relevant
- Keep names consistent across your application

### Custom Attributes
- Include relevant business metrics
- Add debugging context (user IDs, request IDs)
- Use consistent naming conventions
- Avoid sensitive data

### Performance Considerations
- Don't instrument every function
- Focus on critical business operations
- Consider sampling rates for high-volume operations
- Monitor instrumentation overhead

### Error Handling
- Always set span status on success/failure
- Capture exceptions within spans
- Include error context in attributes
- Use proper error handling patterns

## Development

### Project Structure

```
├── backend/
│   ├── server.js              # Express server setup
│   ├── routes/                # API route handlers
│   │   ├── instrumentation.js # Instrumentation endpoints
│   │   └── analysis.js        # Code analysis endpoints
│   └── services/              # Business logic
│       ├── aiService.js       # In-house AI coordination
│       ├── codeAnalyzer.js    # Code structure analysis
│       ├── instrumentationEngine.js # Instrumentation generation
│       └── templateService.js # Language templates
├── frontend/
│   ├── src/
│   │   ├── components/        # React components
│   │   ├── services/          # API client
│   │   └── types/            # TypeScript interfaces
│   └── public/
└── README.md
```

### Adding New Languages

1. Add language patterns to `backend/services/codeAnalyzer.js`
2. Add templates to `backend/services/templateService.js`
3. Update language selector in frontend
4. Add examples to the examples service

### Extending AI Capabilities

The in-house AI service is modular and can be extended:

1. **Code Analysis**: Add new pattern recognition in `codeAnalyzer.js`
2. **Recommendations**: Enhance the recommendation engine in `instrumentationEngine.js`
3. **Templates**: Add new templates and patterns in `templateService.js`

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions:
- Create an issue in the repository
- Contact the Sentry SE team
- Check the examples and documentation

## Roadmap

- [ ] Add more language support (C#, Ruby, PHP)
- [ ] Integration with Sentry CLI for automatic deployment
- [ ] Advanced pattern recognition for frameworks
- [ ] Performance impact analysis
- [ ] Custom template creation
- [ ] Batch processing for multiple files
- [ ] Integration with popular IDEs