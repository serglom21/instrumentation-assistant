class CodeAnalyzer {
  constructor() {
    this.patterns = this.initializePatterns();
  }

  initializePatterns() {
    return {
      javascript: {
        functions: [
          /function\s+(\w+)\s*\([^)]*\)\s*\{/g,
          /(\w+)\s*[:=]\s*(?:async\s+)?function\s*\([^)]*\)\s*\{/g,
          /(\w+)\s*[:=]\s*(?:async\s+)?\([^)]*\)\s*=>\s*\{/g,
          /(?:async\s+)?(\w+)\s*\([^)]*\)\s*\{/g
        ],
        asyncFunctions: /async\s+(?:function\s+)?(\w+)|(\w+)\s*[:=]\s*async/g,
        httpCalls: [
          /fetch\s*\(/g,
          /axios\.[get|post|put|delete|patch]/g,
          /\$\.ajax\s*\(/g,
          /XMLHttpRequest/g
        ],
        databaseCalls: [
          /\.query\s*\(/g,
          /\.execute\s*\(/g,
          /\.findOne\s*\(/g,
          /\.find\s*\(/g,
          /\.save\s*\(/g,
          /\.update\s*\(/g,
          /\.delete\s*\(/g
        ],
        errorHandling: [
          /try\s*\{/g,
          /catch\s*\(/g,
          /\.catch\s*\(/g,
          /throw\s+/g
        ]
      },
      python: {
        functions: [
          /def\s+(\w+)\s*\([^)]*\):/g,
          /async\s+def\s+(\w+)\s*\([^)]*\):/g
        ],
        asyncFunctions: /async\s+def\s+(\w+)/g,
        httpCalls: [
          /requests\.[get|post|put|delete|patch]/g,
          /urllib\.request/g,
          /httpx\./g,
          /aiohttp\./g
        ],
        databaseCalls: [
          /\.execute\s*\(/g,
          /\.query\s*\(/g,
          /\.filter\s*\(/g,
          /\.get\s*\(/g,
          /\.save\s*\(/g,
          /\.create\s*\(/g,
          /\.update\s*\(/g
        ],
        errorHandling: [
          /try:/g,
          /except\s+/g,
          /raise\s+/g,
          /finally:/g
        ]
      },
      java: {
        functions: [
          /(?:public|private|protected)?\s*(?:static)?\s*(?:\w+\s+)?(\w+)\s*\([^)]*\)\s*\{/g
        ],
        asyncFunctions: /CompletableFuture|@Async/g,
        httpCalls: [
          /HttpClient/g,
          /OkHttpClient/g,
          /RestTemplate/g,
          /WebClient/g
        ],
        databaseCalls: [
          /\.executeQuery\s*\(/g,
          /\.executeUpdate\s*\(/g,
          /\.find\s*\(/g,
          /\.save\s*\(/g,
          /@Query/g,
          /EntityManager/g
        ],
        errorHandling: [
          /try\s*\{/g,
          /catch\s*\(/g,
          /throw\s+/g,
          /finally\s*\{/g
        ]
      },
      swift: {
        functions: [
          /func\s+(\w+)\s*\([^)]*\)\s*(?:->\s*\w+)?\s*\{/g
        ],
        asyncFunctions: /async\s+func|await\s+/g,
        httpCalls: [
          /URLSession/g,
          /URLRequest/g,
          /Alamofire/g,
          /\.dataTask/g
        ],
        databaseCalls: [
          /CoreData/g,
          /\.fetch\s*\(/g,
          /\.save\s*\(/g,
          /SQLite/g
        ],
        errorHandling: [
          /do\s*\{/g,
          /catch\s+/g,
          /throw\s+/g,
          /try\s+/g
        ]
      }
    };
  }

  parseCode(code, language) {
    const normalizedLang = language.toLowerCase();
    const patterns = this.patterns[normalizedLang] || this.patterns.javascript;
    
    const structure = {
      functions: this.extractFunctions(code, patterns.functions, language),
      asyncOperations: this.findMatches(code, patterns.asyncFunctions),
      httpCalls: this.findPatternMatches(code, patterns.httpCalls),
      databaseCalls: this.findPatternMatches(code, patterns.databaseCalls),
      errorHandling: this.findPatternMatches(code, patterns.errorHandling),
      complexity: this.calculateComplexity(code),
      lineCount: code.split('\n').length,
      imports: this.extractImports(code, normalizedLang)
    };

    return structure;
  }

  extractFunctions(code, functionPatterns, language) {
    const functions = [];
    const lines = code.split('\n');

    functionPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(code)) !== null) {
        const lineNumber = code.substring(0, match.index).split('\n').length;
        const functionName = match[1] || match[2] || 'anonymous';
        
        if (functionName && functionName !== 'anonymous') {
          // Analyze function content
          const functionContent = this.extractFunctionContent(code, match.index, language);
          const analysis = this.analyzeFunctionContent(functionContent);
          
          functions.push({
            name: functionName,
            line: lineNumber,
            complexity: analysis.complexity,
            hasAsyncOperations: analysis.hasAsyncOperations,
            hasErrorHandling: analysis.hasErrorHandling,
            hasExternalCalls: analysis.hasExternalCalls,
            estimatedExecutionTime: analysis.estimatedExecutionTime,
            content: functionContent.substring(0, 200) + (functionContent.length > 200 ? '...' : '')
          });
        }
      }
    });

    return functions;
  }

  extractFunctionContent(code, startIndex, language) {
    // For Python, use indentation-based extraction
    if (language === 'python') {
      return this.extractPythonFunctionContent(code, startIndex);
    }
    
    // For brace-based languages (JavaScript, Java, etc.)
    let braceCount = 0;
    let currentIndex = startIndex;
    let functionContent = '';
    let foundFirstBrace = false;

    while (currentIndex < code.length) {
      const char = code[currentIndex];
      
      if (char === '{') {
        braceCount++;
        foundFirstBrace = true;
      } else if (char === '}') {
        braceCount--;
      }
      
      if (foundFirstBrace) {
        functionContent += char;
        if (braceCount === 0) {
          break;
        }
      }
      
      currentIndex++;
    }

    return functionContent;
  }

  extractPythonFunctionContent(code, startIndex) {
    const lines = code.split('\n');
    const startLineIndex = code.substring(0, startIndex).split('\n').length - 1;
    let functionContent = '';
    let baseIndentation = null;
    let functionStarted = false;

    for (let i = startLineIndex; i < lines.length; i++) {
      const line = lines[i];
      const trimmedLine = line.trim();
      
      // Skip empty lines and comments
      if (!trimmedLine || trimmedLine.startsWith('#')) {
        if (functionStarted) functionContent += line + '\n';
        continue;
      }

      // Detect function definition line
      if (line.includes('def ') && !functionStarted) {
        functionContent += line + '\n';
        functionStarted = true;
        continue;
      }

      if (functionStarted) {
        const lineIndentation = line.length - line.trimStart().length;
        
        // Set base indentation from first non-empty line after def
        if (baseIndentation === null && trimmedLine) {
          baseIndentation = lineIndentation;
        }

        // If we find a line with same or less indentation than base, function ended
        if (baseIndentation !== null && lineIndentation <= baseIndentation && trimmedLine) {
          // Check if it's a decorator or another function
          if (!trimmedLine.startsWith('@') && !trimmedLine.startsWith('def ')) {
            break;
          }
        }

        functionContent += line + '\n';
      }
    }

    return functionContent;
  }

  analyzeFunctionContent(content) {
    return {
      complexity: this.calculateComplexity(content),
      hasAsyncOperations: /await|async|Promise|\.then\(/.test(content),
      hasErrorHandling: /try|catch|throw/.test(content),
      hasExternalCalls: /fetch|http|axios|request|\.get\(|\.post\(/.test(content),
      estimatedExecutionTime: this.estimateExecutionTime(content)
    };
  }

  calculateComplexity(code) {
    const complexityIndicators = [
      /if\s*\(/g,
      /else\s*{/g,
      /for\s*\(/g,
      /while\s*\(/g,
      /switch\s*\(/g,
      /case\s+/g,
      /catch\s*\(/g,
      /&&|\|\|/g,
      /\?\s*:/g  // ternary operator
    ];

    let complexity = 1; // base complexity
    
    complexityIndicators.forEach(pattern => {
      const matches = code.match(pattern);
      if (matches) {
        complexity += matches.length;
      }
    });

    if (complexity <= 5) return 'low';
    if (complexity <= 15) return 'medium';
    return 'high';
  }

  estimateExecutionTime(content) {
    let timeScore = 0;
    
    // Network operations
    if (/fetch|http|axios|request/.test(content)) timeScore += 3;
    
    // Database operations
    if (/\.query|\.find|\.save|\.update/.test(content)) timeScore += 2;
    
    // File operations
    if (/fs\.|readFile|writeFile/.test(content)) timeScore += 2;
    
    // Loops
    const loops = content.match(/for\s*\(|while\s*\(|forEach/g);
    if (loops) timeScore += loops.length;
    
    // Async operations
    if (/await|\.then\(/.test(content)) timeScore += 1;

    if (timeScore <= 2) return 'fast';
    if (timeScore <= 5) return 'medium';
    return 'slow';
  }

  findMatches(code, pattern) {
    const matches = [];
    let match;
    
    while ((match = pattern.exec(code)) !== null) {
      matches.push({
        match: match[0],
        index: match.index,
        line: code.substring(0, match.index).split('\n').length
      });
    }
    
    return matches;
  }

  findPatternMatches(code, patterns) {
    const allMatches = [];
    
    patterns.forEach(pattern => {
      const matches = this.findMatches(code, pattern);
      allMatches.push(...matches);
    });
    
    return allMatches;
  }

  extractImports(code, language) {
    const importPatterns = {
      javascript: [
        /import\s+.*?from\s+['"](.+?)['"]/g,
        /require\(['"](.+?)['"]\)/g
      ],
      python: [
        /import\s+(\w+)/g,
        /from\s+(\w+)\s+import/g
      ],
      java: [
        /import\s+([^;]+);/g
      ],
      swift: [
        /import\s+(\w+)/g
      ]
    };

    const patterns = importPatterns[language] || importPatterns.javascript;
    const imports = [];

    patterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(code)) !== null) {
        imports.push(match[1]);
      }
    });

    return imports;
  }

  identifyInstrumentationOpportunities(codeStructure, userIntent) {
    const opportunities = [];

    // Parse user intent for specific method names or operations
    const intentAnalysis = this.analyzeUserIntent(userIntent);
    
    // Analyze functions for instrumentation potential
    codeStructure.functions.forEach(func => {
      const opportunity = {
        type: 'function',
        target: func.name,
        line: func.line,
        priority: this.calculatePriority(func, userIntent),
        suggestedSpanName: this.generateSpanName(func.name, userIntent),
        suggestedOperation: this.determineOperation(func, codeStructure),
        suggestedAttributes: this.generateAttributes(func, userIntent),
        reasoning: this.generateReasoning(func, userIntent),
        functionContent: func.content
      };

      opportunities.push(opportunity);
    });

    // Add specific opportunities based on user intent analysis
    const specificOpportunities = this.findSpecificOpportunities(codeStructure, intentAnalysis);
    opportunities.push(...specificOpportunities);

    // Add opportunities for HTTP calls
    if (codeStructure.httpCalls.length > 0) {
      opportunities.push({
        type: 'http_calls',
        count: codeStructure.httpCalls.length,
        priority: 'high',
        suggestedSpanName: 'external_api_call',
        suggestedOperation: 'http.client',
        suggestedAttributes: [
          { key: 'http.method', type: 'string' },
          { key: 'http.url', type: 'string' },
          { key: 'http.status_code', type: 'number' }
        ],
        reasoning: 'External HTTP calls are critical points for performance monitoring'
      });
    }

    // Add opportunities for database calls
    if (codeStructure.databaseCalls.length > 0) {
      opportunities.push({
        type: 'database_calls',
        count: codeStructure.databaseCalls.length,
        priority: 'high',
        suggestedSpanName: 'database_operation',
        suggestedOperation: 'db.query',
        suggestedAttributes: [
          { key: 'db.operation', type: 'string' },
          { key: 'db.rows_affected', type: 'number' },
          { key: 'db.execution_time', type: 'number' }
        ],
        reasoning: 'Database operations often impact performance significantly'
      });
    }

    return opportunities.sort((a, b) => this.priorityWeight(b.priority) - this.priorityWeight(a.priority));
  }

  analyzeUserIntent(userIntent) {
    const intent = {
      mentionedMethods: [],
      mentionedOperations: [],
      performanceKeywords: [],
      businessKeywords: [],
      instrumentationTypes: [],
      actionWords: [],
      businessDomains: []
    };

    const lowerIntent = userIntent.toLowerCase();

    // Extract mentioned method names using multiple strategies
    this.extractMentionedMethods(intent, userIntent);
    
    // Extract action words that indicate methods to instrument
    intent.actionWords = this.extractActionWords(userIntent);
    
    // Extract business domains
    intent.businessDomains = this.extractBusinessDomains(userIntent);
    
    // Performance monitoring keywords
    if (/monitor|performance|timing|duration|latency|speed|response.*time/.test(lowerIntent)) {
      intent.performanceKeywords.push('performance_monitoring');
    }

    // Business logic keywords
    if (/checkout|payment|order|inventory|validate|process|business.*logic/.test(lowerIntent)) {
      intent.businessKeywords.push('business_critical');
    }

    // Instrumentation type preferences
    if (/span|trace|custom.*span|standalone.*span/.test(lowerIntent)) {
      intent.instrumentationTypes.push('span');
    }
    if (/metric|counter|incr|timing/.test(lowerIntent)) {
      intent.instrumentationTypes.push('metrics');
    }

    return intent;
  }

  extractMentionedMethods(intent, userIntent) {
    // Strategy 1: Extract methods mentioned with "method", "function", "call", "operation"
    const methodMatches = userIntent.match(/\b(\w+[\w_]*)\s*(?:method|function|call|operation)/gi);
    if (methodMatches) {
      const methods = methodMatches.map(m => m.replace(/\s*(method|function|call|operation)/gi, '').trim());
      intent.mentionedMethods.push(...methods);
    }

    // Strategy 2: Extract methods mentioned with parentheses
    const specificMethods = userIntent.match(/\b(\w+[\w_]*)\s*\(/g);
    if (specificMethods) {
      const methods = specificMethods.map(m => m.replace(/\s*\(/g, ''));
      intent.mentionedMethods.push(...methods);
    }

    // Strategy 3: Extract methods mentioned with "around", "for", "the"
    const aroundPatterns = [
      /around\s+(?:the\s+)?(\w+[\w_]*)\s+(?:method|function|call)/gi,
      /for\s+(?:the\s+)?(\w+[\w_]*)\s+(?:method|function|call)/gi,
      /instrument\s+(?:the\s+)?(\w+[\w_]*)\s+(?:method|function|call)/gi,
      /monitor\s+(?:the\s+)?(\w+[\w_]*)\s+(?:method|function|call)/gi
    ];
    
    aroundPatterns.forEach(pattern => {
      const matches = userIntent.match(pattern);
      if (matches) {
        matches.forEach(match => {
          const method = match.replace(/around\s+(?:the\s+)?|for\s+(?:the\s+)?|instrument\s+(?:the\s+)?|monitor\s+(?:the\s+)?/gi, '')
                             .replace(/\s+(?:method|function|call)/gi, '')
                             .trim();
          if (method && !intent.mentionedMethods.includes(method)) {
            intent.mentionedMethods.push(method);
          }
        });
      }
    });

    // Strategy 4: Extract camelCase and snake_case method names
    const camelCaseMethods = userIntent.match(/\b([a-z][a-zA-Z0-9]*[A-Z][a-zA-Z0-9]*)\b/g);
    if (camelCaseMethods) {
      camelCaseMethods.forEach(method => {
        if (!intent.mentionedMethods.includes(method)) {
          intent.mentionedMethods.push(method);
        }
      });
    }

    const snakeCaseMethods = userIntent.match(/\b([a-z][a-z0-9_]*)\b/g);
    if (snakeCaseMethods) {
      snakeCaseMethods.forEach(method => {
        if (method.includes('_') && !intent.mentionedMethods.includes(method)) {
          intent.mentionedMethods.push(method);
        }
      });
    }

    // Remove duplicates
    intent.mentionedMethods = [...new Set(intent.mentionedMethods)];
  }

  extractActionWords(userIntent) {
    const actionWords = [];
    const lowerIntent = userIntent.toLowerCase();
    
    // Common action words that indicate methods to instrument
    const commonActions = [
      'process', 'handle', 'execute', 'validate', 'verify', 'check',
      'calculate', 'compute', 'determine', 'send', 'post', 'put',
      'get', 'fetch', 'retrieve', 'create', 'add', 'insert',
      'update', 'modify', 'edit', 'delete', 'remove', 'destroy',
      'order', 'checkout', 'purchase', 'payment', 'billing', 'charge',
      'inventory', 'stock', 'product', 'user', 'customer', 'account',
      'monitor', 'track', 'log', 'record', 'store', 'save'
    ];
    
    commonActions.forEach(action => {
      if (lowerIntent.includes(action)) {
        actionWords.push(action);
      }
    });
    
    return actionWords;
  }

  extractBusinessDomains(userIntent) {
    const domains = [];
    const lowerIntent = userIntent.toLowerCase();
    
    const businessDomains = [
      'ecommerce', 'payment', 'billing', 'inventory', 'order',
      'user', 'customer', 'account', 'product', 'shipping',
      'notification', 'email', 'sms', 'analytics', 'reporting'
    ];
    
    businessDomains.forEach(domain => {
      if (lowerIntent.includes(domain)) {
        domains.push(domain);
      }
    });
    
    return domains;
  }

  findSpecificOpportunities(codeStructure, intentAnalysis) {
    const opportunities = [];

    // Look for specific method calls mentioned in user intent
    intentAnalysis.mentionedMethods.forEach(methodName => {
      codeStructure.functions.forEach(func => {
        if (func.content && func.content.includes(methodName)) {
          opportunities.push({
            type: 'specific_method_call',
            target: methodName,
            parentFunction: func.name,
            line: func.line,
            priority: 'high',
            suggestedSpanName: `${func.name}.${methodName}`,
            suggestedOperation: this.determineOperationFromMethod(methodName),
            suggestedAttributes: [
              { key: 'method.name', value: methodName, type: 'string' },
              { key: 'parent.function', value: func.name, type: 'string' }
            ],
            reasoning: `User specifically requested instrumentation around ${methodName} method call`,
            instrumentationType: intentAnalysis.instrumentationTypes.includes('metrics') ? 'both' : 'span'
          });
        }
      });
    });

    return opportunities;
  }

  determineOperationFromMethod(methodName) {
    const operationMap = {
      'validate_inventory': 'business.validation',
      'get_inventory': 'db.query',
      'decrement_inventory': 'db.update',
      'checkout': 'business.transaction',
      'payment': 'business.payment',
      'process_order': 'business.processing'
    };

    return operationMap[methodName] || 'function.call';
  }

  calculatePriority(func, userIntent) {
    let score = 0;

    // Function complexity
    if (func.complexity === 'high') score += 3;
    else if (func.complexity === 'medium') score += 2;
    else score += 1;

    // Async operations
    if (func.hasAsyncOperations) score += 2;

    // External calls
    if (func.hasExternalCalls) score += 3;

    // Error handling
    if (func.hasErrorHandling) score += 1;

    // Execution time
    if (func.estimatedExecutionTime === 'slow') score += 3;
    else if (func.estimatedExecutionTime === 'medium') score += 2;

    // User intent matching
    if (userIntent) {
      const intent = userIntent.toLowerCase();
      const funcName = func.name.toLowerCase();
      
      if (intent.includes(funcName) || funcName.includes(intent.split(' ')[0])) {
        score += 5;
      }
      
      // Business logic keywords
      const businessKeywords = ['checkout', 'payment', 'order', 'user', 'login', 'process', 'calculate'];
      businessKeywords.forEach(keyword => {
        if (intent.includes(keyword) && funcName.includes(keyword)) {
          score += 2;
        }
      });
    }

    if (score >= 8) return 'high';
    if (score >= 5) return 'medium';
    return 'low';
  }

  priorityWeight(priority) {
    const weights = { high: 3, medium: 2, low: 1 };
    return weights[priority] || 1;
  }

  generateSpanName(functionName, userIntent) {
    // Convert camelCase or snake_case to readable span name
    const readable = functionName
      .replace(/([A-Z])/g, ' $1')
      .replace(/_/g, ' ')
      .toLowerCase()
      .trim();

    // Add context from user intent
    if (userIntent) {
      const intent = userIntent.toLowerCase();
      if (intent.includes('checkout')) return `checkout.${readable}`;
      if (intent.includes('payment')) return `payment.${readable}`;
      if (intent.includes('user')) return `user.${readable}`;
      if (intent.includes('order')) return `order.${readable}`;
      if (intent.includes('api')) return `api.${readable}`;
      if (intent.includes('database')) return `db.${readable}`;
    }

    return readable.replace(/\s+/g, '_');
  }

  determineOperation(func, codeStructure) {
    const functionName = func.name.toLowerCase();
    const content = func.content.toLowerCase();

    // HTTP operations
    if (func.hasExternalCalls || /http|fetch|request|api/.test(content)) {
      return 'http.client';
    }

    // Database operations
    if (/query|find|save|update|delete|insert/.test(content) || /database|db|sql/.test(functionName)) {
      return 'db.query';
    }

    // UI operations
    if (/click|render|display|show|hide|toggle/.test(functionName)) {
      return 'ui.interaction';
    }

    // File operations
    if (/file|read|write|upload|download/.test(content)) {
      return 'file.process';
    }

    // Cache operations
    if (/cache|redis|memcache/.test(content)) {
      return 'cache';
    }

    // Business logic operations
    if (/process|calculate|compute|validate|check/.test(functionName)) {
      return 'function.call';
    }

    return 'custom';
  }

  generateAttributes(func, userIntent) {
    const attributes = [];

    // Function-specific attributes
    attributes.push(
      { key: 'function.name', value: func.name, type: 'string' },
      { key: 'function.complexity', value: func.complexity, type: 'string' }
    );

    // Performance attributes
    if (func.estimatedExecutionTime !== 'fast') {
      attributes.push({ key: 'performance.estimated_time', value: func.estimatedExecutionTime, type: 'string' });
    }

    // Context from user intent
    if (userIntent) {
      const intent = userIntent.toLowerCase();
      
      if (intent.includes('user')) {
        attributes.push({ key: 'user.context', value: 'user_operation', type: 'string' });
      }
      
      if (intent.includes('payment') || intent.includes('checkout')) {
        attributes.push(
          { key: 'business.operation', value: 'payment_flow', type: 'string' },
          { key: 'business.critical', value: true, type: 'boolean' }
        );
      }
      
      if (intent.includes('order')) {
        attributes.push({ key: 'business.operation', value: 'order_management', type: 'string' });
      }
    }

    // Technical attributes
    if (func.hasAsyncOperations) {
      attributes.push({ key: 'operation.async', value: true, type: 'boolean' });
    }

    if (func.hasErrorHandling) {
      attributes.push({ key: 'operation.has_error_handling', value: true, type: 'boolean' });
    }

    return attributes;
  }

  generateReasoning(func, userIntent) {
    const reasons = [];

    if (func.complexity === 'high') {
      reasons.push('High complexity function that could benefit from performance monitoring');
    }

    if (func.hasAsyncOperations) {
      reasons.push('Contains asynchronous operations that may impact performance');
    }

    if (func.hasExternalCalls) {
      reasons.push('Makes external calls that are critical for observability');
    }

    if (func.estimatedExecutionTime === 'slow') {
      reasons.push('Potentially slow operation that should be monitored');
    }

    if (userIntent) {
      const intent = userIntent.toLowerCase();
      const funcName = func.name.toLowerCase();
      
      if (intent.includes(funcName) || funcName.includes(intent.split(' ')[0])) {
        reasons.push('Function name matches user intent, indicating high relevance');
      }
    }

    return reasons.length > 0 ? reasons.join('; ') : 'General function monitoring for observability';
  }
}

module.exports = CodeAnalyzer;