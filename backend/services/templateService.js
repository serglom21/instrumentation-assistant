class TemplateService {
  constructor() {
    this.templates = this.initializeTemplates();
  }

  initializeTemplates() {
    return {
      javascript: {
        imports: `import * as Sentry from "@sentry/browser";`,
        spanTemplate: `Sentry.startSpan({
  name: "{{spanName}}",
  op: "{{operation}}",
  attributes: {
    {{attributes}}
  }
}, () => {
  {{code}}
});`,
        attributeTemplate: `"{{key}}": {{value}}`,
        errorHandling: `span.setStatus({ status: 2 }); // error status`,
        commonOperations: ['http.client', 'db.query', 'custom', 'ui.interaction', 'function.call']
      },
      
      typescript: {
        imports: `import * as Sentry from "@sentry/browser";`,
        spanTemplate: `Sentry.startSpan({
  name: "{{spanName}}",
  op: "{{operation}}",
  attributes: {
    {{attributes}}
  }
}, (): {{returnType}} => {
  {{code}}
});`,
        attributeTemplate: `"{{key}}": {{value}}`,
        errorHandling: `span.setStatus({ status: 2 });`,
        commonOperations: ['http.client', 'db.query', 'custom', 'ui.interaction', 'function.call']
      },

      python: {
        imports: `import sentry_sdk`,
        spanTemplate: `with sentry_sdk.start_span(
    op="{{operation}}",
    name="{{spanName}}"
) as span:
    {{#each attributes}}
    span.set_data("{{key}}", {{value}})
    {{/each}}
    {{code}}`,
        attributeTemplate: `span.set_data("{{key}}", {{value}})`,
        errorHandling: `span.set_status(sentry_sdk.tracing.SpanStatus.INTERNAL_ERROR)`,
        commonOperations: ['http.client', 'db.query', 'custom', 'function.call', 'file.process']
      },

      java: {
        imports: `import io.sentry.Sentry;
import io.sentry.ISpan;
import io.sentry.ITransaction;`,
        spanTemplate: `ISpan span = Sentry.startTransaction("{{spanName}}", "{{operation}}");
try {
    {{#each attributes}}
    span.setData("{{key}}", {{value}});
    {{/each}}
    {{code}}
    span.setStatus(SpanStatus.OK);
} catch (Exception e) {
    span.setStatus(SpanStatus.INTERNAL_ERROR);
    Sentry.captureException(e);
    throw e;
} finally {
    span.finish();
}`,
        attributeTemplate: `span.setData("{{key}}", {{value}});`,
        errorHandling: `span.setStatus(SpanStatus.INTERNAL_ERROR);`,
        commonOperations: ['http.client', 'db.query', 'custom', 'function.call', 'cache']
      },

      swift: {
        imports: `import Sentry`,
        spanTemplate: `let transaction = SentrySDK.startTransaction(
    name: "{{spanName}}",
    operation: "{{operation}}"
)
{{#each attributes}}
transaction.setData(value: {{value}}, key: "{{key}}")
{{/each}}

{{code}}

transaction.finish()`,
        attributeTemplate: `transaction.setData(value: {{value}}, key: "{{key}}")`,
        errorHandling: `transaction.finish(status: .internalError)`,
        commonOperations: ['http.client', 'ui.interaction', 'custom', 'function.call', 'network']
      },

      go: {
        imports: `import "github.com/getsentry/sentry-go"`,
        spanTemplate: `span := sentry.StartSpan(ctx, "{{operation}}", sentry.WithDescription("{{spanName}}"))
defer span.Finish()

{{#each attributes}}
span.SetData("{{key}}", {{value}})
{{/each}}

{{code}}`,
        attributeTemplate: `span.SetData("{{key}}", {{value}})`,
        errorHandling: `span.SetStatus(sentry.SpanStatusInternalError)`,
        commonOperations: ['http.client', 'db.query', 'custom', 'function.call', 'grpc']
      }
    };
  }

  getTemplate(language) {
    const normalizedLang = language.toLowerCase();
    return this.templates[normalizedLang] || this.templates.javascript;
  }

  generateSpanCode(language, spanName, operation, attributes, userCode) {
    const template = this.getTemplate(language);
    
    // Parse the user code to find function declarations
    const instrumentedCode = this.instrumentCodeWithInternalSpans(
      userCode, 
      language, 
      spanName, 
      operation, 
      attributes
    );

    return {
      imports: template.imports,
      code: instrumentedCode,
      errorHandling: template.errorHandling
    };
  }

  instrumentCodeWithInternalSpans(userCode, language, spanName, operation, attributes) {
    const lines = userCode.split('\n');
    const instrumentedLines = [];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmedLine = line.trim();
      
      // Check if this is a function declaration
      if (this.isFunctionDeclaration(trimmedLine, language)) {
        // Add the function declaration line
        instrumentedLines.push(line);
        
        // Add the span right after the function declaration
        const spanCode = this.generateInternalSpan(language, spanName, operation, attributes);
        instrumentedLines.push(spanCode);
        
        // Find the end of the function and add closing span
        const functionEndIndex = this.findFunctionEnd(lines, i, language);
        
        // Add all lines until function end
        for (let j = i + 1; j <= functionEndIndex; j++) {
          instrumentedLines.push(lines[j]);
        }
        
        // Add closing span if needed
        if (language.toLowerCase() === 'javascript' || language.toLowerCase() === 'typescript') {
          const indent = this.getIndentationForLanguage(language);
          instrumentedLines.push(`${indent}});`);
        }
        
        // Skip the lines we've already processed
        i = functionEndIndex;
        continue;
      }
      
      // Regular line - just add it
      instrumentedLines.push(line);
    }
    
    return instrumentedLines.join('\n');
  }

  findFunctionEnd(lines, startIndex, language) {
    let braceCount = 0;
    let foundFirstBrace = false;
    
    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i];
      
      // Count braces
      const openBraces = (line.match(/{/g) || []).length;
      const closeBraces = (line.match(/}/g) || []).length;
      
      if (openBraces > 0) foundFirstBrace = true;
      
      if (foundFirstBrace) {
        braceCount += openBraces;
        braceCount -= closeBraces;
        
        // If we've closed all braces, we've found the function end
        if (braceCount <= 0) {
          return i;
        }
      }
    }
    
    return lines.length - 1; // Fallback to end of file
  }

  generateClosingSpan(language, indent) {
    switch (language.toLowerCase()) {
      case 'javascript':
      case 'typescript':
        return `${indent}});`;
      case 'python':
        return ''; // Python doesn't need closing for context managers
      case 'java':
        return ''; // Java span is handled in the try-catch-finally
      case 'swift':
        return ''; // Swift uses defer
      case 'go':
        return ''; // Go uses defer
      default:
        return `${indent}});`;
    }
  }

  isFunctionDeclaration(line, language) {
    const lowerLine = line.toLowerCase();
    
    switch (language.toLowerCase()) {
      case 'javascript':
      case 'typescript':
        return lowerLine.startsWith('function ') || 
               /^\w+\s*\(/.test(line) || 
               /^\w+\s*[:=]\s*(?:async\s+)?(?:function\s*)?\(/.test(line) ||
               /^(?:async\s+)?\w+\s*\(/.test(line);
      
      case 'python':
        return lowerLine.startsWith('def ') || lowerLine.startsWith('async def ');
      
      case 'java':
        return /(?:public|private|protected)?\s*(?:static)?\s*(?:\w+\s+)?\w+\s*\([^)]*\)\s*\{/.test(line);
      
      case 'swift':
        return lowerLine.startsWith('func ');
      
      case 'go':
        return /^func\s+\w+\s*\(/.test(line);
      
      default:
        return false;
    }
  }

  generateInternalSpan(language, spanName, operation, attributes) {
    const indent = this.getIndentationForLanguage(language);
    
    switch (language.toLowerCase()) {
      case 'javascript':
      case 'typescript':
        return this.generateJavaScriptInternalSpan(spanName, operation, attributes, indent);
      
      case 'python':
        return this.generatePythonInternalSpan(spanName, operation, attributes, indent);
      
      case 'java':
        return this.generateJavaInternalSpan(spanName, operation, attributes, indent);
      
      case 'swift':
        return this.generateSwiftInternalSpan(spanName, operation, attributes, indent);
      
      case 'go':
        return this.generateGoInternalSpan(spanName, operation, attributes, indent);
      
      default:
        return this.generateJavaScriptInternalSpan(spanName, operation, attributes, indent);
    }
  }

  generateJavaScriptInternalSpan(spanName, operation, attributes, indent) {
    const attributesStr = attributes.map(attr => 
      `${indent}    "${attr.key}": ${this.formatValue(attr.value, attr.type)}`
    ).join(',\n');
    
    return `${indent}Sentry.startSpan({
${indent}  name: "${spanName}",
${indent}  op: "${operation}",
${indent}  attributes: {
${attributesStr}
${indent}  }
${indent}}, () => {`;
  }

  generatePythonInternalSpan(spanName, operation, attributes, indent) {
    const attributesStr = attributes.map(attr => 
      `${indent}    span.set_data("${attr.key}", ${this.formatValue(attr.value, attr.type)})`
    ).join('\n');
    
    return `${indent}with sentry_sdk.start_span(
${indent}    op="${operation}",
${indent}    name="${spanName}"
${indent}) as span:
${attributesStr}`;
  }

  generateJavaInternalSpan(spanName, operation, attributes, indent) {
    const attributesStr = attributes.map(attr => 
      `${indent}    span.setData("${attr.key}", ${this.formatValue(attr.value, attr.type)});`
    ).join('\n');
    
    return `${indent}ISpan span = Sentry.startSpan("${spanName}", "${operation}");
${indent}try {
${attributesStr}
${indent}    // Your code here
${indent}    span.setStatus(SpanStatus.OK);
${indent}} catch (Exception e) {
${indent}    span.setStatus(SpanStatus.INTERNAL_ERROR);
${indent}    Sentry.captureException(e);
${indent}    throw e;
${indent}} finally {
${indent}    span.finish();
${indent}}`;
  }

  generateSwiftInternalSpan(spanName, operation, attributes, indent) {
    const attributesStr = attributes.map(attr => 
      `${indent}span.setData(value: ${this.formatValue(attr.value, attr.type)}, key: "${attr.key}")`
    ).join('\n');
    
    return `${indent}let span = SentrySDK.startSpan(
${indent}    name: "${spanName}",
${indent}    operation: "${operation}"
${indent})
${attributesStr}
${indent}defer { span.finish() }`;
  }

  generateGoInternalSpan(spanName, operation, attributes, indent) {
    const attributesStr = attributes.map(attr => 
      `${indent}span.SetData("${attr.key}", ${this.formatValue(attr.value, attr.type)})`
    ).join('\n');
    
    return `${indent}span := sentry.StartSpan(ctx, "${operation}", sentry.WithDescription("${spanName}"))
${indent}defer span.Finish()
${attributesStr}`;
  }

  getIndentationForLanguage(language) {
    switch (language.toLowerCase()) {
      case 'python':
        return '    '; // 4 spaces for Python
      case 'javascript':
      case 'typescript':
      case 'java':
      case 'swift':
      case 'go':
      default:
        return '  '; // 2 spaces for most languages
    }
  }

  formatValue(value, type) {
    switch (type) {
      case 'string':
        return `"${value}"`;
      case 'number':
        return value;
      case 'boolean':
        return value;
      case 'array':
        return JSON.stringify(value);
      default:
        return `"${value}"`;
    }
  }

  getCommonOperations(language) {
    const template = this.getTemplate(language);
    return template.commonOperations;
  }

  generateCheckoutExample(language) {
    const examples = {
      javascript: `// E-commerce checkout function with Sentry instrumentation
import * as Sentry from "@sentry/browser";

async function processCheckout(cartItems, paymentMethod, userId) {
  return await Sentry.startSpan({
    name: "checkout.process",
    op: "function.call",
    attributes: {
      "checkout.items_count": cartItems.length,
      "checkout.total_amount": calculateTotal(cartItems),
      "checkout.payment_method": paymentMethod,
      "user.id": userId
    }
  }, async () => {
    try {
      // Validate cart items
      await Sentry.startSpan({
        name: "checkout.validate_cart",
        op: "validation"
      }, () => validateCart(cartItems));

      // Process payment
      const paymentResult = await Sentry.startSpan({
        name: "checkout.process_payment",
        op: "payment.process",
        attributes: {
          "payment.method": paymentMethod,
          "payment.amount": calculateTotal(cartItems)
        }
      }, () => processPayment(paymentMethod, calculateTotal(cartItems)));

      // Create order
      const order = await Sentry.startSpan({
        name: "checkout.create_order",
        op: "db.create",
        attributes: {
          "order.payment_id": paymentResult.id
        }
      }, () => createOrder(cartItems, paymentResult));

      return { success: true, orderId: order.id };
    } catch (error) {
      Sentry.captureException(error);
      throw error;
    }
  });
}`,

      python: `# E-commerce checkout function with Sentry instrumentation
import sentry_sdk

def process_checkout(cart_items, payment_method, user_id):
    with sentry_sdk.start_span(
        op="function.call",
        name="checkout.process"
    ) as span:
        span.set_data("checkout.items_count", len(cart_items))
        span.set_data("checkout.total_amount", calculate_total(cart_items))
        span.set_data("checkout.payment_method", payment_method)
        span.set_data("user.id", user_id)
        
        try:
            # Validate cart items
            with sentry_sdk.start_span(op="validation", name="checkout.validate_cart"):
                validate_cart(cart_items)
            
            # Process payment
            with sentry_sdk.start_span(
                op="payment.process", 
                name="checkout.process_payment"
            ) as payment_span:
                payment_span.set_data("payment.method", payment_method)
                payment_span.set_data("payment.amount", calculate_total(cart_items))
                payment_result = process_payment(payment_method, calculate_total(cart_items))
            
            # Create order
            with sentry_sdk.start_span(
                op="db.create", 
                name="checkout.create_order"
            ) as order_span:
                order_span.set_data("order.payment_id", payment_result.id)
                order = create_order(cart_items, payment_result)
            
            return {"success": True, "order_id": order.id}
            
        except Exception as e:
            span.set_status(sentry_sdk.tracing.SpanStatus.INTERNAL_ERROR)
            sentry_sdk.capture_exception(e)
            raise`,

      java: `// E-commerce checkout function with Sentry instrumentation
import io.sentry.Sentry;
import io.sentry.ISpan;
import io.sentry.SpanStatus;

public CheckoutResult processCheckout(List<CartItem> cartItems, String paymentMethod, String userId) {
    ISpan span = Sentry.startTransaction("checkout.process", "function.call");
    
    try {
        span.setData("checkout.items_count", cartItems.size());
        span.setData("checkout.total_amount", calculateTotal(cartItems));
        span.setData("checkout.payment_method", paymentMethod);
        span.setData("user.id", userId);
        
        // Validate cart items
        ISpan validationSpan = span.startChild("validation", "checkout.validate_cart");
        try {
            validateCart(cartItems);
            validationSpan.setStatus(SpanStatus.OK);
        } catch (Exception e) {
            validationSpan.setStatus(SpanStatus.INTERNAL_ERROR);
            throw e;
        } finally {
            validationSpan.finish();
        }
        
        // Process payment
        ISpan paymentSpan = span.startChild("payment.process", "checkout.process_payment");
        PaymentResult paymentResult;
        try {
            paymentSpan.setData("payment.method", paymentMethod);
            paymentSpan.setData("payment.amount", calculateTotal(cartItems));
            paymentResult = processPayment(paymentMethod, calculateTotal(cartItems));
            paymentSpan.setStatus(SpanStatus.OK);
        } catch (Exception e) {
            paymentSpan.setStatus(SpanStatus.INTERNAL_ERROR);
            throw e;
        } finally {
            paymentSpan.finish();
        }
        
        // Create order
        ISpan orderSpan = span.startChild("db.create", "checkout.create_order");
        Order order;
        try {
            orderSpan.setData("order.payment_id", paymentResult.getId());
            order = createOrder(cartItems, paymentResult);
            orderSpan.setStatus(SpanStatus.OK);
        } catch (Exception e) {
            orderSpan.setStatus(SpanStatus.INTERNAL_ERROR);
            throw e;
        } finally {
            orderSpan.finish();
        }
        
        span.setStatus(SpanStatus.OK);
        return new CheckoutResult(true, order.getId());
        
    } catch (Exception e) {
        span.setStatus(SpanStatus.INTERNAL_ERROR);
        Sentry.captureException(e);
        throw e;
    } finally {
        span.finish();
    }
}`,

      swift: `// E-commerce checkout function with Sentry instrumentation
import Sentry

func processCheckout(cartItems: [CartItem], paymentMethod: String, userId: String) -> CheckoutResult {
    let transaction = SentrySDK.startTransaction(
        name: "checkout.process",
        operation: "function.call"
    )
    
    transaction.setData(value: cartItems.count, key: "checkout.items_count")
    transaction.setData(value: calculateTotal(cartItems), key: "checkout.total_amount")
    transaction.setData(value: paymentMethod, key: "checkout.payment_method")
    transaction.setData(value: userId, key: "user.id")
    
    do {
        // Validate cart items
        let validationSpan = transaction.startChild(operation: "validation", description: "checkout.validate_cart")
        try {
            validateCart(cartItems)
            validationSpan.finish()
        } catch {
            validationSpan.finish(status: .internalError)
            throw error
        }
        
        // Process payment
        let paymentSpan = transaction.startChild(operation: "payment.process", description: "checkout.process_payment")
        paymentSpan.setData(value: paymentMethod, key: "payment.method")
        paymentSpan.setData(value: calculateTotal(cartItems), key: "payment.amount")
        
        let paymentResult: PaymentResult
        do {
            paymentResult = try processPayment(paymentMethod: paymentMethod, amount: calculateTotal(cartItems))
            paymentSpan.finish()
        } catch {
            paymentSpan.finish(status: .internalError)
            throw error
        }
        
        // Create order
        let orderSpan = transaction.startChild(operation: "db.create", description: "checkout.create_order")
        orderSpan.setData(value: paymentResult.id, key: "order.payment_id")
        
        let order: Order
        do {
            order = try createOrder(cartItems: cartItems, paymentResult: paymentResult)
            orderSpan.finish()
        } catch {
            orderSpan.finish(status: .internalError)
            throw error
        }
        
        transaction.finish()
        return CheckoutResult(success: true, orderId: order.id)
        
    } catch {
        SentrySDK.capture(error: error)
        transaction.finish(status: .internalError)
        throw error
    }
}`
    };

    return examples[language.toLowerCase()] || examples.javascript;
  }
}

module.exports = TemplateService;