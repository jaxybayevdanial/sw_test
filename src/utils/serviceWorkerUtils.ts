import { projectId, publicAnonKey } from './supabase/info';

const SERVER_URL = `https://${projectId}.supabase.co/functions/v1/make-server-80dcd4f1`;

// Service Worker code as a string
export const SERVICE_WORKER_CODE = `
const CACHE_NAME = 'figma-make-v1';
const urlsToCache = [
  '/',
  '/index.html'
];

// Install event - cache resources
self.addEventListener('install', (event) => {
  console.log('[Service Worker] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[Service Worker] Caching app shell');
        return cache.addAll(urlsToCache).catch(err => {
          console.log('[Service Worker] Cache add failed:', err);
        });
      })
  );
  self.skipWaiting();
});

// Activate event - clean old caches
self.addEventListener('activate', (event) => {
  console.log('[Service Worker] Activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[Service Worker] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  return self.clients.claim();
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        if (response) {
          console.log('[Service Worker] Serving from cache:', event.request.url);
          return response;
        }
        
        const fetchRequest = event.request.clone();
        
        return fetch(fetchRequest).then((response) => {
          if (!response || response.status !== 200 || response.type !== 'basic') {
            return response;
          }
          
          const responseToCache = response.clone();
          
          caches.open(CACHE_NAME)
            .then((cache) => {
              cache.put(event.request, responseToCache);
            });
          
          return response;
        }).catch((error) => {
          console.log('[Service Worker] Fetch failed:', error);
          return new Response('Offline - content not available', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: new Headers({
              'Content-Type': 'text/plain'
            })
          });
        });
      })
  );
});

// Handle messages from clients
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.delete(CACHE_NAME).then(() => {
        console.log('[Service Worker] Cache cleared');
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage({ success: true });
        }
      })
    );
  }
});
`;

/**
 * Upload Service Worker file to Supabase Storage via backend
 */
export async function uploadServiceWorkerToSupabase(): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    const response = await fetch(`${SERVER_URL}/upload-sw`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.ok) {
      const error = await response.json();
      console.error('Error uploading to server:', error);
      return { success: false, error: error.error || 'Upload failed' };
    }
    
    const data = await response.json();
    console.log('Service Worker uploaded successfully:', data);
    return { success: true, url: data.url };
  } catch (error) {
    console.error('Error in uploadServiceWorkerToSupabase:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}

/**
 * Get Service Worker URL from Supabase Storage
 */
export async function getServiceWorkerUrl(): Promise<{ url?: string; error?: string }> {
  try {
    const response = await fetch(`${SERVER_URL}/sw-url`, {
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`
      }
    });
    
    if (!response.ok) {
      const error = await response.json();
      return { error: error.error || 'Failed to get URL' };
    }
    
    const data = await response.json();
    return { url: data.url };
  } catch (error) {
    console.error('Error getting Service Worker URL:', error);
    return { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}

/**
 * Register Service Worker - will only work when deployed on a proper domain
 * Not supported in iframe environments like Figma Make
 */
export async function registerServiceWorkerFromSupabase(): Promise<{
  registration?: ServiceWorkerRegistration;
  error?: string;
}> {
  try {
    if (!('serviceWorker' in navigator)) {
      return { error: 'Service Workers не поддерживаются этим браузером' };
    }
    
    // Check if running in iframe
    const inIframe = window.self !== window.top;
    if (inIframe) {
      return { 
        error: 'Service Workers не могут быть зарегистрированы в iframe из-за ограничений безопасности браузера. Задеплойте приложение на собственный домен для полной функциональности.' 
      };
    }
    
    console.log('[SW] Starting registration process...');
    
    // Upload to Supabase Storage first
    const uploadResult = await uploadServiceWorkerToSupabase();
    if (!uploadResult.success || !uploadResult.url) {
      return { error: uploadResult.error || 'Failed to upload Service Worker' };
    }
    
    console.log('[SW] Uploaded to Supabase, URL:', uploadResult.url);
    
    // Try to register from the backend endpoint (will work on deployed domain)
    const swUrl = `${SERVER_URL}/sw.js`;
    console.log('[SW] Attempting to register from:', swUrl);
    
    const registration = await navigator.serviceWorker.register(swUrl, {
      scope: '/',
      type: 'classic'
    });
    
    console.log('[SW] Service Worker registered successfully:', registration);
    
    return { registration };
  } catch (error) {
    console.error('[SW] Error registering Service Worker:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    // Provide helpful error messages
    if (errorMessage.includes('SecurityError') || errorMessage.includes('origin')) {
      return { 
        error: 'Ошибка безопасности: Service Worker должен быть с того же домена. Задеплойте приложение на собственный домен.' 
      };
    }
    
    if (errorMessage.includes('data:') || errorMessage.includes('blob:')) {
      return { 
        error: 'Браузер не поддерживает регистрацию Service Worker через data: или blob: URLs в iframe окружении.' 
      };
    }
    
    return { error: errorMessage };
  }
}
