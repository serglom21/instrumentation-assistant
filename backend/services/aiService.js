const CodeAnalyzer = require('./codeAnalyzer');
const InstrumentationEngine = require('./instrumentationEngine');

class AIService {
  constructor() {
    this.codeAnalyzer = new CodeAnalyzer();
    this.instrumentationEngine = new InstrumentationEngine();
  }

  async analyzeCode(code, language, userIntent) {
    try {
      // Parse and analyze the code structure
      const codeStructure = this.codeAnalyzer.parseCode(code, language);
      
      // Identify instrumentation opportunities
      const opportunities = this.codeAnalyzer.identifyInstrumentationOpportunities(
        codeStructure, 
        userIntent
      );
      
      // Generate recommendations
      const recommendations = this.instrumentationEngine.generateRecommendations(
        opportunities, 
        language, 
        userIntent
      );
      
      return {
        analysis: {
          detectedFunctions: codeStructure.functions,
          instrumentationOpportunities: opportunities,
          recommendedAttributes: recommendations.attributes
        },
        instrumentedCode: this.instrumentationEngine.generateInstrumentedCode(
          code, 
          language, 
          recommendations
        ),
        suggestions: recommendations.suggestions,
        bestPractices: this.getBestPractices(language)
      };
    } catch (error) {
      console.error('AI Service Error:', error);
      throw new Error('Failed to analyze code with in-house AI');
    }
  }

  async generateInstrumentation(codeContext, language, spanName, attributes, operation) {
    try {
      // Use our in-house instrumentation engine
      const instrumentationSpec = {
        spanName,
        operation,
        attributes,
        context: { code: codeContext }
      };
      
      return this.instrumentationEngine.generateSpecificInstrumentation(
        instrumentationSpec,
        language
      );
    } catch (error) {
      console.error('Instrumentation Generation Error:', error);
      throw new Error('Failed to generate instrumentation');
    }
  }

  getBestPractices(language) {
    const practices = {
      javascript: [
        'Use Sentry.startSpan() for most instrumentation needs',
        'Add meaningful custom attributes for debugging context',
        'Set span status appropriately on errors',
        'Use async/await patterns with spans',
        'Avoid creating spans for very fast operations'
      ],
      python: [
        'Use context managers (with statement) for automatic span management',
        'Set span data with descriptive keys and values',
        'Handle exceptions within span context',
        'Use appropriate span operations for different activities',
        'Create nested spans for sub-operations within functions',
        'Use sentry_sdk.start_span() for all instrumentation needs'
      ],
      java: [
        'Always call span.finish() in finally blocks',
        'Set span status and data appropriately',
        'Use try-with-resources when possible',
        'Add contextual data with setData() method',
        'Handle exceptions properly within spans'
      ],
      swift: [
        'Use defer statements to ensure spans are finished',
        'Set span data for debugging context',
        'Handle errors with proper span status',
        'Use descriptive span names and operations',
        'Capture user interaction context'
      ],
      go: [
        'Use defer span.Finish() for automatic cleanup',
        'Pass context through function calls',
        'Set span data for debugging information',
        'Use proper error handling with span status',
        'Leverage Go contexts for span propagation'
      ]
    };

    return practices[language.toLowerCase()] || practices.javascript;
  }
}

module.exports = AIService;