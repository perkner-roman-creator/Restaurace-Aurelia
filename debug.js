/**
 * Debug Helper for Restaurace Aurelia
 * 
 * Open browser console (F12) and run:
 * AureliaDebug.check()
 */

window.AureliaDebug = {
  version: '1.0.0',
  
  check() {
    console.group('🔍 Aurelia Debug Check');
    
    // EmailJS
    console.log('📧 EmailJS:');
    const emailConfig = window.EmailJS || {};
    console.log('  Service ID:', emailConfig.serviceId);
    console.log('  Reservation Template:', emailConfig.templateIdReservation);
    console.log('  Contact Template:', emailConfig.templateIdContact);
    console.log('  Public Key:', emailConfig.publicKey);
    console.log('  Initialized:', emailConfig.initialized);
    
    // Google Analytics
    console.log('\n📊 Google Analytics:');
    console.log('  gtag available:', typeof gtag !== 'undefined');
    console.log('  dataLayer:', window.dataLayer?.length || 0, 'entries');
    
    // Cookie Consent
    console.log('\n🍪 Cookie Consent:');
    const consent = localStorage.getItem('cookieConsent');
    console.log('  Status:', consent || 'not set');
    
    // Service Worker
    console.log('\n⚙️ Service Worker:');
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then(reg => {
        console.log('  Registered:', !!reg);
        console.log('  Active:', !!reg?.active);
        console.log('  Scope:', reg?.scope);
      });
    } else {
      console.log('  Not supported');
    }
    
    // Reservations
    console.log('\n📝 Reservations:');
    const reservations = JSON.parse(localStorage.getItem('aurelia_reservations') || '[]');
    console.log('  Count:', reservations.length);
    if (reservations.length > 0) {
      console.log('  Latest:', reservations[reservations.length - 1]);
    }
    
    // Rate Limiting
    console.log('\n🔒 Rate Limiting:');
    if (window.Security?.rateLimiter) {
      console.log('  Active limits:', window.Security.rateLimiter.size);
    }
    
    // Performance
    console.log('\n⚡ Performance:');
    if (performance.getEntriesByType) {
      const navigation = performance.getEntriesByType('navigation')[0];
      if (navigation) {
        console.log('  DOM Load:', Math.round(navigation.domContentLoadedEventEnd), 'ms');
        console.log('  Page Load:', Math.round(navigation.loadEventEnd), 'ms');
      }
    }
    
    console.groupEnd();
    
    return {
      emailjs: emailConfig,
      analytics: typeof gtag !== 'undefined',
      consent,
      reservations: reservations.length,
      serviceWorker: 'serviceWorker' in navigator
    };
  },
  
  clearReservations() {
    localStorage.removeItem('aurelia_reservations');
    console.log('✅ Reservations cleared');
  },
  
  clearConsent() {
    localStorage.removeItem('cookieConsent');
    console.log('✅ Cookie consent cleared');
  },
  
  testToast() {
    if (window.Toast) {
      Toast.success('Test success message');
      Toast.error('Test error message');
      Toast.warning('Test warning message');
      Toast.info('Test info message');
      console.log('✅ Toast notifications sent');
    } else {
      console.error('❌ Toast system not available');
    }
  },
  
  testEmail() {
    console.log('📧 Testing EmailJS...');
    console.log('Fill out a form and check the console for errors');
    console.log('Or check EmailJS dashboard: https://dashboard.emailjs.com');
  }
};

// Auto-run check if ?debug parameter present
if (window.location.search.includes('debug')) {
  window.addEventListener('load', () => {
    setTimeout(() => AureliaDebug.check(), 1000);
  });
}

console.log('🔧 Debug helper loaded. Run: AureliaDebug.check()');
