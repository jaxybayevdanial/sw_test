import { useEffect, useState } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Alert, AlertDescription } from './ui/alert';
import { CheckCircle2, XCircle, RefreshCw, Trash2, Wifi, WifiOff, Database, Code, Rocket, Upload } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import DeploymentInstructions from './DeploymentInstructions';
import { 
  uploadServiceWorkerToSupabase, 
  registerServiceWorkerFromSupabase,
  SERVICE_WORKER_CODE 
} from '../utils/serviceWorkerUtils';

export default function ServiceWorkerDemo() {
  const [swStatus, setSwStatus] = useState<'unsupported' | 'registering' | 'registered' | 'error' | 'restricted' | 'demo'>('demo');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [cacheInfo, setCacheInfo] = useState<string[]>([]);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [cacheApiSupported, setCacheApiSupported] = useState('caches' in window);
  const [cachedUrls, setCachedUrls] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  useEffect(() => {
    // Check if service workers are supported
    if (!('serviceWorker' in navigator)) {
      setSwStatus('unsupported');
      setErrorMessage('Браузер не поддерживает Service Workers');
      return;
    }

    // Check if we're in an iframe (Figma Make environment)
    const inIframe = window.self !== window.top;
    if (inIframe) {
      setSwStatus('demo');
      setErrorMessage('Service Workers не могут быть зарегистрированы в iframe (Figma Make). Используйте Cache API или задеплойте на собственный домен.');
    }

    // Get initial cache info
    getCacheInfo();
    getDetailedCacheInfo();

    // Listen for online/offline events
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleUploadAndRegister = async () => {
    // Check if in iframe
    const inIframe = window.self !== window.top;
    if (inIframe) {
      setErrorMessage('⚠️ Service Workers не могут быть зарегистрированы в iframe из-за ограничений безопасности браузера. Задеплойте на собственный домен для полной функциональности.');
      setSwStatus('demo');
      return;
    }

    setIsUploading(true);
    setSwStatus('registering');
    setErrorMessage('');
    setUploadSuccess(false);
    
    try {
      const { registration, error } = await registerServiceWorkerFromSupabase();
      
      if (error || !registration) {
        throw new Error(error || 'Failed to register');
      }
      
      setRegistration(registration);
      setSwStatus('registered');
      setUploadSuccess(true);
      setErrorMessage('');
      console.log('Service Worker registered successfully:', registration);

      // Check for updates
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              setUpdateAvailable(true);
            }
          });
        }
      });

      // Get cache info
      getCacheInfo();
      getDetailedCacheInfo();
    } catch (error) {
      console.error('Service Worker registration failed:', error);
      setSwStatus('error');
      const errorMsg = error instanceof Error ? error.message : 'Неизвестная ошибка';
      setErrorMessage(`❌ ${errorMsg}`);
    } finally {
      setIsUploading(false);
    }
  };

  const registerServiceWorker = async () => {
    // Redirect to Supabase method
    await handleUploadAndRegister();
  };

  const getDetailedCacheInfo = async () => {
    if ('caches' in window) {
      try {
        const cacheNames = await caches.keys();
        const urls: string[] = [];
        
        for (const cacheName of cacheNames) {
          const cache = await caches.open(cacheName);
          const requests = await cache.keys();
          urls.push(...requests.map(req => req.url));
        }
        
        setCachedUrls(urls);
      } catch (error) {
        console.error('Error getting cache details:', error);
      }
    }
  };

  const testCacheApi = async () => {
    if (!('caches' in window)) return;
    
    try {
      const cacheName = 'figma-make-demo-cache';
      const cache = await caches.open(cacheName);
      
      // Cache some test data
      const testUrl = window.location.href;
      const response = new Response(JSON.stringify({
        message: 'Test cached data',
        timestamp: new Date().toISOString()
      }), {
        headers: { 'Content-Type': 'application/json' }
      });
      
      await cache.put(testUrl, response);
      console.log('Test data cached successfully');
      
      getCacheInfo();
      getDetailedCacheInfo();
    } catch (error) {
      console.error('Cache API test failed:', error);
    }
  };

  const getCacheInfo = async () => {
    if ('caches' in window) {
      const cacheNames = await caches.keys();
      setCacheInfo(cacheNames);
    }
  };

  const handleUpdate = () => {
    if (registration && registration.waiting) {
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      window.location.reload();
    }
  };

  const handleClearCache = async () => {
    if ('caches' in window) {
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map(name => caches.delete(name)));
      setCacheInfo([]);
      setCachedUrls([]);
      console.log('All caches cleared');
      
      // Re-register service worker
      if (registration) {
        await registration.unregister();
        await registerServiceWorker();
      }
    }
  };

  const handleUnregister = async () => {
    if (registration) {
      await registration.unregister();
      setSwStatus('registering');
      setCacheInfo([]);
      console.log('Service Worker unregistered');
    }
  };

  return (
    <div className="container mx-auto p-8 max-w-4xl">
      <div className="space-y-6">
        <div className="text-center space-y-2">
          <h1>Service Worker Demo</h1>
          <p className="text-muted-foreground">
            Демонстрация работы Service Workers в Figma Make
          </p>
        </div>

        {/* Status Cards */}
        <div className="grid md:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {swStatus === 'registered' ? (
                  <CheckCircle2 className="w-5 h-5 text-green-500" />
                ) : swStatus === 'error' || swStatus === 'unsupported' ? (
                  <XCircle className="w-5 h-5 text-red-500" />
                ) : (
                  <RefreshCw className="w-5 h-5 text-yellow-500 animate-spin" />
                )}
                Service Worker Status
              </CardTitle>
              <CardDescription>Current registration state</CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant={
                swStatus === 'registered' ? 'default' : 
                swStatus === 'error' || swStatus === 'unsupported' || swStatus === 'restricted' ? 'destructive' : 
                'secondary'
              }>
                {swStatus === 'registered' && 'Active'}
                {swStatus === 'registering' && 'Registering...'}
                {swStatus === 'error' && 'Error'}
                {swStatus === 'restricted' && 'Restricted'}
                {swStatus === 'unsupported' && 'Not Supported'}
              </Badge>
              <p className="mt-4 text-sm text-muted-foreground">
                {swStatus === 'registered' && 'Service Worker успешно зарегистрирован и акти��ен'}
                {swStatus === 'registering' && 'Регистрация Service Worker...'}
                {swStatus === 'error' && 'Ошибка при регистрации Service Worker'}
                {swStatus === 'restricted' && 'Ограничен в iframe (используйте Cache API)'}
                {swStatus === 'unsupported' && 'Браузер не поддерживает Service Workers'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {isOnline ? (
                  <Wifi className="w-5 h-5 text-green-500" />
                ) : (
                  <WifiOff className="w-5 h-5 text-red-500" />
                )}
                Network Status
              </CardTitle>
              <CardDescription>Connection state</CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant={isOnline ? 'default' : 'secondary'}>
                {isOnline ? 'Online' : 'Offline'}
              </Badge>
              <p className="mt-4 text-sm text-muted-foreground">
                {isOnline 
                  ? 'Подключение к интернету активно' 
                  : 'Работа в офлайн режиме благодаря Service Worker'}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Success Alert */}
        {uploadSuccess && (
          <Alert>
            <CheckCircle2 className="h-4 w-4" />
            <AlertDescription>
              Service Worker успешно загружен в Supabase Storage и зарегистрирован!
            </AlertDescription>
          </Alert>
        )}

        {/* Error/Demo Alert */}
        {(swStatus === 'error' || swStatus === 'demo') && errorMessage && (
          <Alert variant={swStatus === 'demo' ? 'default' : 'destructive'}>
            {swStatus === 'demo' ? <Rocket className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
            <AlertDescription>
              <div className="space-y-2">
                <p>{errorMessage}</p>
                {swStatus === 'demo' && (
                  <p className="text-sm">
                    <strong>Что работает в Figma Make:</strong> Cache API (см. вкладку Cache API)<br />
                    <strong>Полная функциональность:</strong> Задеплойте на собственный домен (см. вкладку Deployment)
                  </p>
                )}
              </div>
            </AlertDescription>
          </Alert>
        )}

        {/* Update Alert */}
        {updateAvailable && (
          <Alert>
            <RefreshCw className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between">
              <span>Доступно обновление Service Worker</span>
              <Button size="sm" onClick={handleUpdate}>
                Обновить
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <Tabs defaultValue="cache" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="cache">Cache API</TabsTrigger>
            <TabsTrigger value="sw">Service Worker</TabsTrigger>
            <TabsTrigger value="deploy">Deployment</TabsTrigger>
            <TabsTrigger value="code">Code</TabsTrigger>
          </TabsList>

          <TabsContent value="cache" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="w-5 h-5" />
                  Cache API Demo
                </CardTitle>
                <CardDescription>
                  Работает в Figma Make без ограничений
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Alert>
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertDescription>
                    Cache API {cacheApiSupported ? 'поддерживается' : 'не поддерживается'} вашим браузером
                  </AlertDescription>
                </Alert>
                
                <div>
                  <p className="mb-2">Активные кеши:</p>
                  {cacheInfo.length > 0 ? (
                    <div className="space-y-2">
                      {cacheInfo.map((cacheName) => (
                        <Badge key={cacheName} variant="outline">
                          {cacheName}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Нет активных кешей</p>
                  )}
                </div>

                {cachedUrls.length > 0 && (
                  <div>
                    <p className="mb-2">Кешированные URL ({cachedUrls.length}):</p>
                    <div className="max-h-40 overflow-y-auto space-y-1">
                      {cachedUrls.slice(0, 10).map((url, index) => (
                        <p key={index} className="text-xs text-muted-foreground truncate">
                          {url}
                        </p>
                      ))}
                      {cachedUrls.length > 10 && (
                        <p className="text-xs text-muted-foreground">
                          ... и еще {cachedUrls.length - 10}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex gap-2 flex-wrap">
                  <Button 
                    variant="default" 
                    size="sm" 
                    onClick={testCacheApi}
                    disabled={!cacheApiSupported}
                  >
                    <Database className="w-4 h-4 mr-2" />
                    Тест Cache API
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => {
                      getCacheInfo();
                      getDetailedCacheInfo();
                    }}
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Обновить
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleClearCache}
                    disabled={cacheInfo.length === 0}
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Очистить
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sw" className="space-y-4">
            <Alert variant={swStatus === 'demo' ? 'default' : 'default'}>
              <Rocket className="h-4 w-4" />
              <AlertDescription>
                <strong>Ограничение браузера:</strong> Service Workers не могут быть зарегистрированы в iframe (Figma Make) из-за политики безопасности. 
                Браузеры блокируют все методы регистрации: blob:, data:, cross-origin URLs.
                <br /><br />
                <strong>Решение:</strong> Задеплойте приложение на собственный домен (Vercel, Netlify, Cloudflare Pages) - там Service Worker будет работать полностью!
              </AlertDescription>
            </Alert>

            <Card>
              <CardHeader>
                <CardTitle>Service Worker Management</CardTitle>
                <CardDescription>
                  {swStatus === 'demo' 
                    ? 'Недоступно в iframe - используйте Cache API или задеплойте приложение'
                    : 'Управление через Supabase Storage'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button 
                  className="w-full"
                  onClick={handleUploadAndRegister}
                  disabled={swStatus === 'registered' || swStatus === 'unsupported' || isUploading || swStatus === 'demo'}
                >
                  {isUploading ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Загрузка и регистрация...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 mr-2" />
                      {swStatus === 'demo' ? 'Недоступно в iframe' : 'Зарегистрировать Service Worker'}
                    </>
                  )}
                </Button>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={handleUnregister}
                  disabled={swStatus !== 'registered'}
                >
                  Отменить регистрацию
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Возможности Service Worker</CardTitle>
                <CardDescription>Что может делать Service Worker</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 shrink-0" />
                    <span>Кеширование статических ресурсов для быстрой загрузки</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 shrink-0" />
                    <span>Работа приложения в офлайн режиме</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 shrink-0" />
                    <span>Автоматическое обновление кешей при изменении версии</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 shrink-0" />
                    <span>Перехват сетевых запросов</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <XCircle className="w-4 h-4 mt-0.5 text-yellow-500 shrink-0" />
                    <span>Ограничен в iframe окружении (Figma Make)</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="deploy" className="space-y-4">
            <DeploymentInstructions />
          </TabsContent>

          <TabsContent value="code" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Code className="w-5 h-5" />
                  Service Worker Code
                </CardTitle>
                <CardDescription>Код находится в /sw.js</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="mb-3">
                  <Badge variant="outline">Хранится в Supabase Storage: make-80dcd4f1-sw-storage/sw.js</Badge>
                </div>
                <div className="bg-muted p-4 rounded-lg overflow-x-auto max-h-96 overflow-y-auto">
                  <pre className="text-xs">
{SERVICE_WORKER_CODE}
                  </pre>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Использование в вашем приложении</CardTitle>
                <CardDescription>Как интегрировать Supabase Service Worker</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="bg-muted p-4 rounded-lg overflow-x-auto">
                  <pre className="text-xs">
{`import { registerServiceWorkerFromSupabase } from './utils/serviceWorkerUtils';

// В вашем приложении
async function init() {
  const { registration, error } = 
    await registerServiceWorkerFromSupabase();
    
  if (error) {
    console.error('SW registration failed:', error);
  } else {
    console.log('SW registered:', registration);
  }
}`}
                  </pre>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
