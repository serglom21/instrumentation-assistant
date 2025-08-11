const TemplateService = require('./templateService');

class InstrumentationEngine {
  constructor() {
    this.templateService = new TemplateService();
    this.instrumentationRules = this.initializeRules();
  }

  initializeRules() {
    return {
      patterns: {
        // Function patterns that commonly need instrumentation
        criticalBusinessLogic: [
          /checkout|payment|billing|order|purchase/i,
          /login|auth|security|verification/i,
          /upload|download|file|image/i,
          /email|notification|message/i,
          /calculate|compute|process|validate/i
        ],
        
        // Performance critical operations
        performanceCritical: [
          /query|search|filter|sort/i,
          /api|http|request|fetch/i,
          /cache|redis|memcache/i,
          /encrypt|decrypt|hash/i,
          /export|import|migration/i
        ],
        
        // Error prone operations
        errorProne: [
          /parse|transform|convert/i,
          /network|socket|connection/i,
          /database|db|sql|orm/i,
          /external|third.*party|integration/i,
          /async|promise|await/i
        ]
      },
      
      operations: {
        // Map function types to appropriate Sentry operations
        business: 'function.call',
        api: 'http.client',
        database: 'db.query',
        file: 'file.process',
        ui: 'ui.interaction',
        cache: 'cache',
        auth: 'auth',
        custom: 'custom'
      }
    };
  }

  generateRecommendations(opportunities, language, userIntent) {
    const recommendations = {
      attributes: [],
      suggestions: [],
      instrumentation: []
    };

    opportunities.forEach(opportunity => {
      const rec = this.createRecommendation(opportunity, language, userIntent);
      recommendations.instrumentation.push(rec);
      recommendations.attributes.push(...rec.attributes);
      recommendations.suggestions.push(rec.suggestion);
    });

    // Add language-specific recommendations
    const langSpecific = this.getLanguageSpecificRecommendations(language, userIntent);
    recommendations.suggestions.push(...langSpecific);

    // Add contextual recommendations based on user intent
    const contextual = this.getContextualRecommendations(userIntent, opportunities);
    recommendations.suggestions.push(...contextual);

    return recommendations;
  }

  createRecommendation(opportunity, language, userIntent) {
    const baseAttributes = [
      { key: 'service.name', value: 'user_service', type: 'string' },
      { key: 'operation.type', value: opportunity.type, type: 'string' }
    ];

    // Add opportunity-specific attributes
    const specificAttributes = opportunity.suggestedAttributes || [];
    const allAttributes = [...baseAttributes, ...specificAttributes];

    // Generate business context attributes
    const businessAttributes = this.generateBusinessAttributes(userIntent, opportunity);
    allAttributes.push(...businessAttributes);

    return {
      target: opportunity.target,
      spanName: opportunity.suggestedSpanName,
      operation: opportunity.suggestedOperation,
      attributes: allAttributes,
      priority: opportunity.priority,
      suggestion: `Instrument ${opportunity.target} with ${opportunity.suggestedOperation} operation to monitor ${opportunity.reasoning}`,
      code: this.generateInstrumentationCode(opportunity, language, allAttributes)
    };
  }

  generateBusinessAttributes(userIntent, opportunity) {
    const attributes = [];
    
    if (!userIntent) return attributes;

    const intent = userIntent.toLowerCase();
    
    // E-commerce context
    if (intent.includes('checkout') || intent.includes('payment')) {
      attributes.push(
        { key: 'business.flow', value: 'checkout', type: 'string' },
        { key: 'business.critical', value: true, type: 'boolean' },
        { key: 'revenue.impact', value: 'high', type: 'string' }
      );
    }
    
    // User management context
    if (intent.includes('user') || intent.includes('account')) {
      attributes.push(
        { key: 'business.flow', value: 'user_management', type: 'string' },
        { key: 'user.interaction', value: true, type: 'boolean' }
      );
    }
    
    // API/Integration context
    if (intent.includes('api') || intent.includes('integration')) {
      attributes.push(
        { key: 'business.flow', value: 'api_integration', type: 'string' },
        { key: 'external.dependency', value: true, type: 'boolean' }
      );
    }
    
    // Data processing context
    if (intent.includes('process') || intent.includes('calculate')) {
      attributes.push(
        { key: 'business.flow', value: 'data_processing', type: 'string' },
        { key: 'processing.type', value: 'business_logic', type: 'string' }
      );
    }

    return attributes;
  }

  generateInstrumentationCode(opportunity, language, attributes) {
    const template = this.templateService.getTemplate(language);
    
    // Create a simple function wrapper as example
    const sampleCode = this.generateSampleCode(opportunity, language);
    
    return this.templateService.generateSpanCode(
      language,
      opportunity.suggestedSpanName,
      opportunity.suggestedOperation,
      attributes,
      sampleCode
    );
  }

  generateSampleCode(opportunity, language) {
    const samples = {
      javascript: `// Original function logic here
const result = await ${opportunity.target}();
return result;`,
      python: `# Original function logic here
result = ${opportunity.target}()
return result`,
      java: `// Original method logic here
Result result = ${opportunity.target}();
return result;`,
      swift: `// Original function logic here
let result = ${opportunity.target}()
return result`,
      go: `// Original function logic here
result := ${opportunity.target}()
return result`
    };

    return samples[language.toLowerCase()] || samples.javascript;
  }

  generateInstrumentedCode(originalCode, language, recommendations) {
    let instrumentedCode = originalCode;
    const template = this.templateService.getTemplate(language);
    
    // Add imports at the top
    const imports = template.imports;
    instrumentedCode = this.addImports(instrumentedCode, imports, language);
    
    // Apply instrumentation for each recommendation
    recommendations.instrumentation.forEach(rec => {
      if (rec.priority === 'high' || rec.priority === 'medium') {
        instrumentedCode = this.applyInstrumentation(
          instrumentedCode, 
          rec, 
          language
        );
      }
    });

    return instrumentedCode;
  }

  addImports(code, imports, language) {
    const lines = code.split('\n');
    let insertIndex = 0;
    
    // Find where to insert imports based on language
    switch (language.toLowerCase()) {
      case 'javascript':
      case 'typescript':
        // Find after existing imports or at the top
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].trim().startsWith('import') || lines[i].trim().startsWith('require')) {
            insertIndex = i + 1;
          } else if (lines[i].trim() && !lines[i].trim().startsWith('//')) {
            break;
          }
        }
        break;
      case 'python':
        // Find after existing imports
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].trim().startsWith('import') || lines[i].trim().startsWith('from')) {
            insertIndex = i + 1;
          } else if (lines[i].trim() && !lines[i].trim().startsWith('#')) {
            break;
          }
        }
        break;
      case 'java':
        // Find after package declaration and existing imports
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].trim().startsWith('package') || lines[i].trim().startsWith('import')) {
            insertIndex = i + 1;
          } else if (lines[i].trim()) {
            break;
          }
        }
        break;
      case 'swift':
        // Find after existing imports
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].trim().startsWith('import')) {
            insertIndex = i + 1;
          } else if (lines[i].trim()) {
            break;
          }
        }
        break;
    }

    lines.splice(insertIndex, 0, imports, '');
    return lines.join('\n');
  }

  applyInstrumentation(code, recommendation, language) {
    // For now, add instrumentation as comments
    // In a production system, this would use AST parsing and modification
    const instrumentationComment = this.generateInstrumentationComment(recommendation, language);
    
    // Find the function and add instrumentation
    const functionPattern = this.getFunctionPattern(recommendation.target, language);
    
    if (functionPattern) {
      const match = code.match(functionPattern);
      if (match) {
        const replacement = match[0] + '\n' + instrumentationComment;
        code = code.replace(functionPattern, replacement);
      }
    }

    return code;
  }

  generateInstrumentationComment(recommendation, language) {
    const commentPrefix = this.getCommentPrefix(language);
    
    return `${commentPrefix} Sentry Instrumentation Suggestion:
${commentPrefix} Span: ${recommendation.spanName}
${commentPrefix} Operation: ${recommendation.operation}
${commentPrefix} Priority: ${recommendation.priority}
${commentPrefix} Attributes: ${recommendation.attributes.map(attr => `${attr.key}=${attr.value}`).join(', ')}
${commentPrefix} 
${commentPrefix} Example implementation:
${commentPrefix} ${recommendation.code.code.split('\n').join('\n' + commentPrefix + ' ')}`;
  }

  getCommentPrefix(language) {
    const prefixes = {
      javascript: '//',
      typescript: '//',
      python: '#',
      java: '//',
      swift: '//',
      go: '//'
    };
    return prefixes[language.toLowerCase()] || '//';
  }

  getFunctionPattern(functionName, language) {
    const patterns = {
      javascript: new RegExp(`(function\\s+${functionName}\\s*\\(|${functionName}\\s*[:=]\\s*(?:async\\s+)?function|${functionName}\\s*[:=]\\s*(?:async\\s+)?\\([^)]*\\)\\s*=>)`),
      python: new RegExp(`(def\\s+${functionName}\\s*\\()`),
      java: new RegExp(`((?:public|private|protected)?\\s*(?:static)?\\s*(?:\\w+\\s+)?${functionName}\\s*\\()`),
      swift: new RegExp(`(func\\s+${functionName}\\s*\\()`),
      go: new RegExp(`(func\\s+(?:\\(\\w+\\s+\\*?\\w+\\)\\s+)?${functionName}\\s*\\()`)
    };

    return patterns[language.toLowerCase()];
  }

  generateSpecificInstrumentation(spec, language) {
    const { spanName, operation, attributes, context } = spec;
    
    // Generate properly placed instrumentation based on user code
    const instrumentedCode = this.intelligentlyInstrumentCode(context, spec, language);
    
    return {
      code: instrumentedCode.code,
      imports: this.getImportsForLanguage(language),
      explanation: this.generateExplanation(spec, language),
      bestPractices: this.getInstrumentationBestPractices(language),
      examples: this.getRelatedExamples(operation, language)
    };
  }

  intelligentlyInstrumentCode(context, spec, language) {
    const { spanName, operation, attributes } = spec;
    const originalCode = context.code;
    
    switch (language.toLowerCase()) {
      case 'python':
        return this.instrumentPythonCode(originalCode, spec);
      case 'javascript':
      case 'typescript':
        return this.instrumentJavaScriptCode(originalCode, spec);
      case 'java':
        return this.instrumentJavaCode(originalCode, spec);
      default:
        return this.instrumentGenericCode(originalCode, spec);
    }
  }

  instrumentPythonCode(originalCode, spec) {
    const { spanName, operation, attributes } = spec;
    let instrumentedCode = originalCode;

    // Add imports if not present
    if (!originalCode.includes('import sentry_sdk')) {
      instrumentedCode = 'import sentry_sdk\n\n' + instrumentedCode;
    }

    // Find function definitions and instrument them
    const lines = originalCode.split('\n');
    const instrumentedLines = [];
    let functionStarted = false;
    let functionIndent = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmedLine = line.trim();
      
      // Check if this is a function definition (like @app.route('/checkout', methods=['POST']))
      if (trimmedLine.includes('@app.route')) {
        instrumentedLines.push(line);
        
        // Add the next line (function definition)
        if (i + 1 < lines.length) {
          i++;
          const defLine = lines[i];
          instrumentedLines.push(defLine);
          
          // Start instrumenting the function body with a span
          if (defLine.trim().startsWith('def ')) {
            functionStarted = true;
            functionIndent = '    '; // Standard Python indentation
            
            // Add a span to wrap the entire function execution
            instrumentedLines.push(functionIndent + `with sentry_sdk.start_span(op="${operation}", name="${spanName}") as span:`);
            
            // Add span attributes
            if (attributes && attributes.length > 0) {
              attributes.forEach(attr => {
                instrumentedLines.push(functionIndent + `    span.set_data("${attr.key}", "${attr.value}")`);
              });
              instrumentedLines.push(''); // Empty line for readability
            }
          }
        }
        continue;
      }
      
      // If we're inside a function, add extra indentation to nest under the span
      if (functionStarted && line.trim()) {
        const currentIndent = this.getLineIndentation(line);
        const extraIndent = '    '; // Extra indentation for span block
        
        // Special handling for specific method calls
        if (this.containsTargetMethodCall(line, spec)) {
          const methodCall = this.extractMethodCall(line);
          instrumentedLines.push(currentIndent + extraIndent + `with sentry_sdk.start_span(op="${this.getOperationForMethod(methodCall)}", description="${methodCall}"):`);
          instrumentedLines.push(currentIndent + extraIndent + '    ' + line.trim());
          continue;
        }
        
        // Special handling for user-mentioned method patterns in conditional blocks
        if (this.shouldInstrumentConditionalBlock(trimmedLine, spec)) {
          const methodName = this.extractMethodFromConditional(trimmedLine);
          const spanLine = currentIndent + extraIndent + `with sentry_sdk.start_span(op="${this.getOperationForMethod(methodName)}", description="${methodName}"):`;
          instrumentedLines.push(spanLine);
          instrumentedLines.push(currentIndent + extraIndent + '    ' + trimmedLine);
          continue;
        }
        
        // Regular line with extra indentation
        instrumentedLines.push(currentIndent + extraIndent + line.trim());
      } else if (line.trim() === '') {
        // Empty lines
        instrumentedLines.push(line);
      } else if (!functionStarted) {
        // Lines before function definition
        instrumentedLines.push(line);
      }
    }

    return {
      code: instrumentedLines.join('\n')
    };
  }

  containsTargetMethodCall(line, spec) {
    // Dynamic method detection based on user intent and code patterns
    const userIntent = spec.context?.userIntent || '';
    const mentionedMethods = this.extractMentionedMethodsFromIntent(userIntent);
    
    // Check if this line contains any mentioned methods from user intent
    if (mentionedMethods.length > 0) {
      const hasMentionedMethod = mentionedMethods.some(method => {
        const methodPattern = new RegExp(`\\b${method}\\s*\\(`, 'i');
        return methodPattern.test(line);
      });
      if (hasMentionedMethod) return true;
    }
    
    // Dynamic pattern detection based on common method naming conventions
    const dynamicPatterns = this.generateDynamicPatterns(line, userIntent);
    
    // Also check for common method patterns that should always be instrumented
    const commonPatterns = [
      /\b(process|handle|execute|run)\w*\s*\(/i,
      /\b(validate|verify|check|confirm)\w*\s*\(/i,
      /\b(calculate|compute|determine|figure)\w*\s*\(/i,
      /\b(send|post|put|patch|request|call|invoke)\w*\s*\(/i,
      /\b(get|fetch|retrieve|find|select|query)\w*\s*\(/i,
      /\b(create|add|insert|new)\w*\s*\(/i,
      /\b(update|modify|edit|change|set)\w*\s*\(/i,
      /\b(delete|remove|destroy)\w*\s*\(/i,
      /\b(save|store|persist)\w*\s*\(/i,
      /\b(order|checkout|purchase|buy|cart)\w*\s*\(/i,
      /\b(payment|billing|charge|refund|transaction)\w*\s*\(/i,
      /\b(inventory|stock|product|item)\w*\s*\(/i,
      /\b(user|customer|account|profile|member)\w*\s*\(/i,
      /\b(notification|email|sms|message|alert)\w*\s*\(/i,
      /\b(shipping|delivery|transport|logistics)\w*\s*\(/i,
      /\b(analytics|report|metrics|stats)\w*\s*\(/i
    ];
    
    const allPatterns = [...dynamicPatterns, ...commonPatterns];
    
    return allPatterns.some(pattern => pattern.test(line));
  }

  generateDynamicPatterns(line, userIntent) {
    const patterns = [];
    const lowerIntent = userIntent.toLowerCase();
    
    // Extract action words from user intent
    const actionWords = this.extractActionWordsFromIntent(userIntent);
    
    // Generate patterns based on action words
    actionWords.forEach(action => {
      // Create patterns for common method naming conventions
      patterns.push(new RegExp(`\\b${action}\\w*\\s*\\(`, 'i')); // processOrder, processPayment, etc.
      patterns.push(new RegExp(`\\b${action}_\\w+\\s*\\(`, 'i')); // process_order, process_payment, etc.
    });
    
    // Add common method patterns based on intent keywords
    if (/process|handle|execute/i.test(lowerIntent)) {
      patterns.push(/\b(process|handle|execute)\w*\s*\(/i);
    }
    
    if (/validate|verify|check/i.test(lowerIntent)) {
      patterns.push(/\b(validate|verify|check)\w*\s*\(/i);
    }
    
    if (/calculate|compute|determine/i.test(lowerIntent)) {
      patterns.push(/\b(calculate|compute|determine)\w*\s*\(/i);
    }
    
    if (/send|post|put|patch/i.test(lowerIntent)) {
      patterns.push(/\b(send|post|put|patch)\w*\s*\(/i);
    }
    
    if (/get|fetch|retrieve/i.test(lowerIntent)) {
      patterns.push(/\b(get|fetch|retrieve)\w*\s*\(/i);
    }
    
    if (/create|add|insert/i.test(lowerIntent)) {
      patterns.push(/\b(create|add|insert)\w*\s*\(/i);
    }
    
    if (/update|modify|edit/i.test(lowerIntent)) {
      patterns.push(/\b(update|modify|edit)\w*\s*\(/i);
    }
    
    if (/delete|remove|destroy/i.test(lowerIntent)) {
      patterns.push(/\b(delete|remove|destroy)\w*\s*\(/i);
    }
    
    // Add business domain patterns
    if (/order|checkout|purchase/i.test(lowerIntent)) {
      patterns.push(/\b(order|checkout|purchase)\w*\s*\(/i);
    }
    
    if (/payment|billing|charge/i.test(lowerIntent)) {
      patterns.push(/\b(payment|billing|charge)\w*\s*\(/i);
    }
    
    if (/inventory|stock|product/i.test(lowerIntent)) {
      patterns.push(/\b(inventory|stock|product)\w*\s*\(/i);
    }
    
    if (/user|customer|account/i.test(lowerIntent)) {
      patterns.push(/\b(user|customer|account)\w*\s*\(/i);
    }
    
    return patterns;
  }

  extractActionWordsFromIntent(userIntent) {
    const actionWords = [];
    const lowerIntent = userIntent.toLowerCase();
    
    // Common action words that indicate methods to instrument
    const commonActions = [
      'process', 'handle', 'execute', 'validate', 'verify', 'check',
      'calculate', 'compute', 'determine', 'send', 'post', 'put',
      'get', 'fetch', 'retrieve', 'create', 'add', 'insert',
      'update', 'modify', 'edit', 'delete', 'remove', 'destroy',
      'order', 'checkout', 'purchase', 'payment', 'billing', 'charge',
      'inventory', 'stock', 'product', 'user', 'customer', 'account'
    ];
    
    commonActions.forEach(action => {
      if (lowerIntent.includes(action)) {
        actionWords.push(action);
      }
    });
    
    // Extract custom action words using NLP-like patterns
    const customActions = userIntent.match(/\b(\w+)\s+(?:method|function|call|operation)/gi);
    if (customActions) {
      customActions.forEach(match => {
        const action = match.replace(/\s+(?:method|function|call|operation)/gi, '').trim();
        if (action && !actionWords.includes(action)) {
          actionWords.push(action);
        }
      });
    }
    
    return actionWords;
  }

  extractMethodCall(line) {
    const match = line.match(/(\w+)\s*\(/);
    return match ? match[1] : 'unknown';
  }

  getOperationForMethod(methodName) {
    // Intelligent operation mapping based on method name patterns and context
    const lowerMethodName = methodName.toLowerCase();
    
    // Database operations
    if (/^(get|fetch|find|select|query|retrieve)/.test(lowerMethodName)) {
      return 'db.query';
    }
    if (/^(update|modify|edit|change|set)/.test(lowerMethodName)) {
      return 'db.update';
    }
    if (/^(create|insert|add|new)/.test(lowerMethodName)) {
      return 'db.create';
    }
    if (/^(delete|remove|destroy)/.test(lowerMethodName)) {
      return 'db.delete';
    }
    if (/^(save|store|persist)/.test(lowerMethodName)) {
      return 'db.save';
    }
    
    // HTTP/API operations  
    if (/^(send|post|put|patch|request|call|invoke)/.test(lowerMethodName)) {
      return 'http.client';
    }
    
    // Business operations
    if (/^(process|handle|execute|run)/.test(lowerMethodName)) {
      return 'business.processing';
    }
    if (/^(validate|verify|check|confirm)/.test(lowerMethodName)) {
      return 'business.validation';
    }
    if (/^(calculate|compute|determine|figure)/.test(lowerMethodName)) {
      return 'business.calculation';
    }
    if (/(payment|billing|charge|refund|transaction)/.test(lowerMethodName)) {
      return 'business.payment';
    }
    if (/(order|checkout|purchase|buy|cart)/.test(lowerMethodName)) {
      return 'business.transaction';
    }
    if (/(inventory|stock|product|item)/.test(lowerMethodName)) {
      return 'business.inventory';
    }
    if (/(user|customer|account|profile|member)/.test(lowerMethodName)) {
      return 'business.user';
    }
    if (/(notification|email|sms|message|alert)/.test(lowerMethodName)) {
      return 'business.notification';
    }
    if (/(shipping|delivery|transport|logistics)/.test(lowerMethodName)) {
      return 'business.shipping';
    }
    if (/(analytics|report|metrics|stats)/.test(lowerMethodName)) {
      return 'business.analytics';
    }
    
    // File operations
    if (/^(upload|download|read|write|open|close|file)/.test(lowerMethodName)) {
      return 'file.process';
    }
    
    // Cache operations
    if (/(cache|redis|memcache|memory)/.test(lowerMethodName)) {
      return 'cache';
    }
    
    // Security operations
    if (/(auth|login|logout|authenticate|authorize|security)/.test(lowerMethodName)) {
      return 'security';
    }
    
    // Monitoring operations
    if (/(monitor|track|log|record|audit)/.test(lowerMethodName)) {
      return 'monitoring';
    }
    
    // Default to function call
    return 'function.call';
  }

  getLineIndentation(line) {
    const match = line.match(/^(\s*)/);
    return match ? match[1] : '';
  }

  instrumentJavaScriptCode(originalCode, spec) {
    const lines = originalCode.split('\n');
    const instrumentedLines = [];
    let inFunction = false;
    let functionIndent = '';
    let currentIndent = '';
    let braceCount = 0;
    let functionStarted = false;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmedLine = line.trim();
      
      // Detect function declaration
      if ((trimmedLine.startsWith('function ') || trimmedLine.match(/^\w+\s*\(/)) && !inFunction) {
        inFunction = true;
        functionIndent = this.getLineIndentation(line);
        currentIndent = functionIndent;
        braceCount = 0;
        functionStarted = false;
        
        // Add the function declaration
        instrumentedLines.push(line);
        
        // Add the main span right after function declaration
        const spanName = spec.spanName || 'function.span';
        const operation = spec.operation || 'function.call';
        const spanLine = functionIndent + '  ' + `Sentry.startSpan({`;
        const spanNameLine = functionIndent + '    ' + `name: "${spanName}",`;
        const spanOpLine = functionIndent + '    ' + `op: "${operation}",`;
        const spanDescLine = functionIndent + '    ' + `description: "${spanName}"`;
        const spanStartLine = functionIndent + '  ' + `}, (span) => {`;
        
        instrumentedLines.push(spanLine);
        instrumentedLines.push(spanNameLine);
        instrumentedLines.push(spanOpLine);
        instrumentedLines.push(spanDescLine);
        instrumentedLines.push(spanStartLine);
        
        // Add attributes if provided
        if (spec.attributes && spec.attributes.length > 0) {
          spec.attributes.forEach(attr => {
            const attrLine = functionIndent + '    ' + `span.setAttribute("${attr.key}", "${attr.value}");`;
            instrumentedLines.push(attrLine);
          });
        }
        
        functionStarted = true;
        continue;
      }
      
      // Count braces to track function scope
      if (inFunction) {
        const openBraces = (line.match(/{/g) || []).length;
        const closeBraces = (line.match(/}/g) || []).length;
        braceCount += openBraces;
        braceCount -= closeBraces;
      }
      
      // Check if we're inside a function and this line contains a method call to instrument
      if (inFunction && functionStarted && this.containsTargetMethodCall(line, spec)) {
        const methodCall = this.extractMethodCall(line);
        const operation = this.getOperationForMethod(methodCall);
        
        // Add the method span before the method call
        const methodSpanStart = currentIndent + '    ' + `Sentry.startSpan({`;
        const methodSpanName = currentIndent + '      ' + `name: "${methodCall}",`;
        const methodSpanOp = currentIndent + '      ' + `op: "${operation}",`;
        const methodSpanDesc = currentIndent + '      ' + `description: "${methodCall}"`;
        const methodSpanStartBlock = currentIndent + '    ' + `}, (span) => {`;
        
        instrumentedLines.push(methodSpanStart);
        instrumentedLines.push(methodSpanName);
        instrumentedLines.push(methodSpanOp);
        instrumentedLines.push(methodSpanDesc);
        instrumentedLines.push(methodSpanStartBlock);
        
        // Add the method call with proper indentation
        const methodCallLine = currentIndent + '      ' + line.trim();
        instrumentedLines.push(methodCallLine);
        
        // Close the method span
        const methodSpanEnd = currentIndent + '    ' + `});`;
        instrumentedLines.push(methodSpanEnd);
        
        continue;
      }
      
      // Check for function end (closing brace and braceCount is 0)
      if (inFunction && trimmedLine === '}' && braceCount <= 0) {
        // Close the main span before closing the function
        const spanEnd = currentIndent + '  ' + `});`;
        instrumentedLines.push(spanEnd);
        instrumentedLines.push(line);
        inFunction = false;
        functionStarted = false;
        continue;
      }
      
      // Regular line
      instrumentedLines.push(line);
    }
    
    return {
      code: instrumentedLines.join('\n')
    };
  }

  instrumentJavaCode(originalCode, spec) {
    // Similar logic for Java
    return { code: originalCode };
  }

  instrumentGenericCode(originalCode, spec) {
    // Fallback for other languages
    return { code: originalCode };
  }

  shouldInstrumentConditionalBlock(line, spec) {
    // Look for conditional blocks that involve business logic patterns
    const businessLogicPatterns = [
      /if\s+\w*validate\w*/i,     // validation conditionals
      /if\s+\w*process\w*/i,      // processing conditionals  
      /if\s+\w*inventory\w*/i,    // inventory conditionals
      /if\s+\w*payment\w*/i,      // payment conditionals
      /if\s+\w*order\w*/i,        // order conditionals
      /if\s+\w*user\w*/i,         // user conditionals
      /if\s+\w*auth\w*/i,         // authentication conditionals
      /if\s+\w*check\w*/i,        // check conditionals
      /if\s+\w*verify\w*/i        // verification conditionals
    ];
    
    return businessLogicPatterns.some(pattern => pattern.test(line));
  }

  extractMethodFromConditional(line) {
    // Extract method names from conditional statements like "if validate_inventory:"
    const matches = line.match(/if\s+(\w+)/);
    if (matches) {
      return matches[1];
    }
    
    // Try to find method names in the conditional expression
    const methodMatches = line.match(/(\w+_\w+|\w+(?=\s*[=:<>]))/g);
    return methodMatches ? methodMatches[0] : 'conditional_logic';
  }

  extractMentionedMethodsFromIntent(userIntent) {
    if (!userIntent) return [];
    
    const methods = [];
    
    // Look for "around the X method call" patterns
    const aroundMethodPattern = /around\s+(?:the\s+)?(\w+(?:_\w+)*)\s+method/gi;
    let match;
    while ((match = aroundMethodPattern.exec(userIntent)) !== null) {
      methods.push(match[1]);
    }
    
    // Look for "instrument X method" patterns  
    const instrumentMethodPattern = /instrument(?:\s+the)?\s+(\w+(?:_\w+)*)\s+method/gi;
    while ((match = instrumentMethodPattern.exec(userIntent)) !== null) {
      methods.push(match[1]);
    }
    
    // Look for "X method call" patterns
    const methodCallPattern = /(\w+(?:_\w+)*)\s+method\s+call/gi;
    while ((match = methodCallPattern.exec(userIntent)) !== null) {
      methods.push(match[1]);
    }
    
    // Look for method names followed by parentheses in intent
    const methodParenPattern = /(\w+(?:_\w+)*)\s*\(/g;
    while ((match = methodParenPattern.exec(userIntent)) !== null) {
      methods.push(match[1]);
    }
    
    return [...new Set(methods)]; // Remove duplicates
  }

  getImportsForLanguage(language) {
    const imports = {
      python: 'import sentry_sdk',
      javascript: 'import * as Sentry from "@sentry/browser";',
      typescript: 'import * as Sentry from "@sentry/browser";',
      java: 'import io.sentry.Sentry;\nimport io.sentry.ISpan;',
      swift: 'import Sentry',
      go: 'import "github.com/getsentry/sentry-go"'
    };
    
    return imports[language.toLowerCase()] || imports.javascript;
  }

  enhanceInstrumentation(instrumentationCode, language) {
    const enhanced = { ...instrumentationCode };
    
    // Add error handling patterns
    const errorHandling = this.getErrorHandlingPattern(language);
    enhanced.code = enhanced.code.replace('{{code}}', `try {
      {{code}}
      // Set success status
      ${this.getSuccessStatusCode(language)}
    } catch (error) {
      // Handle error and set span status
      ${errorHandling}
      throw error;
    }`);

    return enhanced;
  }

  getErrorHandlingPattern(language) {
    const patterns = {
      javascript: `span.setStatus({ status: 2 }); // error status
      Sentry.captureException(error);`,
      python: `span.set_status(sentry_sdk.tracing.SpanStatus.INTERNAL_ERROR)
      sentry_sdk.capture_exception(error)`,
      java: `span.setStatus(SpanStatus.INTERNAL_ERROR);
      Sentry.captureException(error);`,
      swift: `span.finish(status: .internalError)
      SentrySDK.capture(error: error)`,
      go: `span.SetStatus(sentry.SpanStatusInternalError)
      sentry.CaptureException(error)`
    };

    return patterns[language.toLowerCase()] || patterns.javascript;
  }

  getSuccessStatusCode(language) {
    const patterns = {
      javascript: 'span.setStatus({ status: 1 }); // success status',
      python: 'span.set_status(sentry_sdk.tracing.SpanStatus.OK)',
      java: 'span.setStatus(SpanStatus.OK);',
      swift: 'span.finish(status: .ok)',
      go: 'span.SetStatus(sentry.SpanStatusOK)'
    };

    return patterns[language.toLowerCase()] || patterns.javascript;
  }

  generateExplanation(spec, language) {
    return `This instrumentation creates a span named "${spec.spanName}" with operation "${spec.operation}".
The span will capture execution time and custom attributes including:
${spec.attributes.map(attr => `- ${attr.key}: ${attr.value} (${attr.type})`).join('\n')}

This helps monitor performance and provides debugging context for this operation in your ${language} application.`;
  }

  getInstrumentationBestPractices(language) {
    return [
      `Always import the Sentry SDK at the top of your ${language} files`,
      'Use descriptive span names that indicate the business operation',
      'Add relevant custom attributes for debugging context',
      'Set span status appropriately on success and failure',
      'Avoid creating spans for very fast operations (< 1ms)',
      'Use standard operation names when possible (http.client, db.query, etc.)',
      'Include error handling within your spans'
    ];
  }

  getRelatedExamples(operation, language) {
    const examples = {
      'http.client': 'External API calls, webhook requests, third-party service integration',
      'db.query': 'Database operations, ORM queries, data retrieval and updates',
      'function.call': 'Business logic functions, calculations, data processing',
      'ui.interaction': 'User interface events, button clicks, form submissions',
      'file.process': 'File uploads, downloads, image processing, document generation',
      'cache': 'Redis operations, in-memory caching, cache invalidation'
    };

    return examples[operation] || 'Custom business logic operations';
  }

  getLanguageSpecificRecommendations(language, userIntent) {
    const recommendations = [];

    switch (language.toLowerCase()) {
      case 'javascript':
      case 'typescript':
        recommendations.push(
          'Use async/await patterns with Sentry spans for better error handling',
          'Consider instrumenting Promise chains and callback functions',
          'Add spans around DOM manipulation for UI performance tracking'
        );
        break;
      case 'python':
        recommendations.push(
          'Use context managers (with statement) for automatic span cleanup',
          'Instrument Flask/Django route handlers for web applications',
          'Add spans around CPU-intensive operations like data processing'
        );
        break;
      case 'java':
        recommendations.push(
          'Use try-with-resources or finally blocks to ensure spans are closed',
          'Instrument Spring Boot controllers and service methods',
          'Add spans around CompletableFuture and async operations'
        );
        break;
      case 'swift':
        recommendations.push(
          'Use defer statements to ensure spans are finished',
          'Instrument ViewController lifecycle methods',
          'Add spans around Core Data operations and network calls'
        );
        break;
    }

    return recommendations;
  }

  getContextualRecommendations(userIntent, opportunities) {
    const recommendations = [];

    if (!userIntent) return recommendations;

    const intent = userIntent.toLowerCase();
    const hasHighPriorityOps = opportunities.some(op => op.priority === 'high');

    if (intent.includes('checkout') || intent.includes('payment')) {
      recommendations.push(
        'Focus on payment flow instrumentation for revenue protection',
        'Add custom attributes for payment method, amount, and currency',
        'Monitor checkout funnel conversion rates with span attributes',
        'Set up alerts for payment processing failures'
      );
    }

    if (intent.includes('performance') || intent.includes('slow')) {
      recommendations.push(
        'Identify bottlenecks by instrumenting the slowest functions first',
        'Add database query performance monitoring',
        'Monitor external API call latencies',
        'Track memory usage and resource consumption'
      );
    }

    if (intent.includes('error') || intent.includes('debugging')) {
      recommendations.push(
        'Add comprehensive error context in span attributes',
        'Instrument error-prone operations like file I/O and network calls',
        'Capture user context and request parameters for debugging',
        'Set up custom tags for different error scenarios'
      );
    }

    if (hasHighPriorityOps) {
      recommendations.push(
        'Start with high-priority instrumentation opportunities',
        'Test instrumentation in development before deploying to production',
        'Monitor span overhead to ensure minimal performance impact'
      );
    }

    return recommendations;
  }
}

module.exports = InstrumentationEngine;