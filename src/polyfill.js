// Web3 polyfills for browser compatibility
try {
  // Import Buffer
  const { Buffer } = require('buffer');
  
  // Make Buffer global
  if (typeof window !== 'undefined') {
    window.Buffer = Buffer;
    global = window;
  }
  
  // Polyfill process
  if (typeof process === 'undefined') {
    global.process = {
      env: { NODE_ENV: 'development' },
      version: '16.0.0',
      versions: { node: '16.0.0' },
      nextTick: function(fn) { setTimeout(fn, 0); },
      browser: true,
      cwd: function() { return '/'; },
      argv: [],
      platform: 'browser',
      title: 'browser',
      stderr: {},
      stdout: {},
      pid: 1,
      release: {},
      on: function() {},
      once: function() {},
      off: function() {},
      emit: function() {},
      prependListener: function() {},
      prependOnceListener: function() {}
    };
  }
  
  console.log('✅ Polyfills loaded successfully');
} catch (error) {
  console.error('❌ Error loading polyfills:', error);
  
  // Fallback polyfills without imports
  if (typeof window !== 'undefined') {
    window.global = window;
    
    if (!window.Buffer) {
      window.Buffer = {
        from: function(data) {
          if (typeof data === 'string') {
            return new TextEncoder().encode(data);
          }
          return new Uint8Array(data);
        },
        alloc: function(size) { return new Uint8Array(size); },
        isBuffer: function() { return false; }
      };
    }
    
    if (!window.process) {
      window.process = {
        env: { NODE_ENV: 'development' },
        version: '16.0.0',
        nextTick: function(fn) { setTimeout(fn, 0); },
        browser: true
      };
    }
    
    console.log('✅ Fallback polyfills loaded');
  }
}
