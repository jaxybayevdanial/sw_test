import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "npm:@supabase/supabase-js@2";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Create Supabase client with service role key
const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
);

const BUCKET_NAME = 'make-80dcd4f1-sw-storage';
const SW_FILE_NAME = 'sw.js';

// Service Worker code
const SERVICE_WORKER_CODE = `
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

// Upload Service Worker to Supabase Storage
app.post("/make-server-80dcd4f1/upload-sw", async (c) => {
  try {
    console.log('[Upload SW] Starting upload process...');
    
    // Check if bucket exists, create if not
    const { data: buckets, error: listError } = await supabaseAdmin.storage.listBuckets();
    
    if (listError) {
      console.error('[Upload SW] Error listing buckets:', listError);
      return c.json({ error: `Failed to list buckets: ${listError.message}` }, 500);
    }
    
    const bucketExists = buckets?.some(bucket => bucket.name === BUCKET_NAME);
    console.log('[Upload SW] Bucket exists:', bucketExists);
    
    if (!bucketExists) {
      console.log('[Upload SW] Creating bucket...');
      const { error: createError } = await supabaseAdmin.storage.createBucket(BUCKET_NAME, {
        public: true,
        fileSizeLimit: 1024 * 1024, // 1MB
      });
      
      if (createError) {
        console.error('[Upload SW] Error creating bucket:', createError);
        return c.json({ error: `Failed to create bucket: ${createError.message}` }, 500);
      }
      console.log('[Upload SW] Bucket created successfully');
    }
    
    // Upload the Service Worker file
    console.log('[Upload SW] Uploading file...');
    const { error: uploadError } = await supabaseAdmin.storage
      .from(BUCKET_NAME)
      .upload(SW_FILE_NAME, new Blob([SERVICE_WORKER_CODE], { type: 'application/javascript' }), {
        cacheControl: '3600',
        upsert: true,
        contentType: 'application/javascript',
      });
    
    if (uploadError) {
      console.error('[Upload SW] Error uploading file:', uploadError);
      return c.json({ error: `Failed to upload file: ${uploadError.message}` }, 500);
    }
    
    // Get public URL
    const { data: urlData } = supabaseAdmin.storage
      .from(BUCKET_NAME)
      .getPublicUrl(SW_FILE_NAME);
    
    console.log('[Upload SW] Upload successful, URL:', urlData.publicUrl);
    
    return c.json({ 
      success: true, 
      url: urlData.publicUrl,
      message: 'Service Worker uploaded successfully'
    });
    
  } catch (error) {
    console.error('[Upload SW] Unexpected error:', error);
    return c.json({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }, 500);
  }
});

// Get Service Worker URL
app.get("/make-server-80dcd4f1/sw-url", async (c) => {
  try {
    const { data } = supabaseAdmin.storage
      .from(BUCKET_NAME)
      .getPublicUrl(SW_FILE_NAME);
    
    return c.json({ url: data.publicUrl });
  } catch (error) {
    console.error('[Get SW URL] Error:', error);
    return c.json({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }, 500);
  }
});

// Serve Service Worker file with correct MIME type
app.get("/make-server-80dcd4f1/sw.js", async (c) => {
  try {
    console.log('[Serve SW] Request received');
    
    // Return the Service Worker code with correct headers
    return new Response(SERVICE_WORKER_CODE, {
      status: 200,
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Service-Worker-Allowed': '/',
        'Cache-Control': 'public, max-age=3600',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (error) {
    console.error('[Serve SW] Error:', error);
    return c.json({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }, 500);
  }
});

// Health check endpoint
app.get("/make-server-80dcd4f1/health", (c) => {
  return c.json({ status: "ok" });
});

Deno.serve(app.fetch);