import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Alert, AlertDescription } from './ui/alert';
import { AlertCircle, CheckCircle2, Download, Globe, Code2 } from 'lucide-react';

export default function DeploymentInstructions() {
  return (
    <div className="space-y-4">
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          <strong>Важно:</strong> Service Workers <strong>не могут работать в iframe</strong> (Figma Make) из-за ограничений безопасности браузера. 
          Браузеры блокируют регистрацию через blob:, data: и cross-origin URLs в iframe окружении.
          <br /><br />
          <strong>Решение:</strong> Задеплойте приложение на собственный домен - там все будет работать!
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            Развертывание на реальном хостинге
          </CardTitle>
          <CardDescription>
            Как запустить Service Worker на обычном сервере
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h3 className="mb-2">1. Netlify / Vercel</h3>
            <div className="bg-muted p-3 rounded-lg text-sm space-y-2">
              <p>Создайте файл <code className="bg-background px-1 rounded">public/sw.js</code></p>
              <p>Скопируйте код из вкладки "Code"</p>
              <p>Деплой через Git или CLI - Service Worker заработает автоматически</p>
            </div>
          </div>

          <div>
            <h3 className="mb-2">2. GitHub Pages</h3>
            <div className="bg-muted p-3 rounded-lg text-sm space-y-2">
              <p>Поместите <code className="bg-background px-1 rounded">sw.js</code> в корень репозитория</p>
              <p>GitHub Pages автоматически обслужит его с правильным MIME типом</p>
            </div>
          </div>

          <div>
            <h3 className="mb-2">3. Собственный сервер (Node.js/Express)</h3>
            <div className="bg-muted p-3 rounded-lg overflow-x-auto">
              <pre className="text-xs">
{`app.get('/sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.sendFile(path.join(__dirname, 'sw.js'));
});`}
              </pre>
            </div>
          </div>

          <div>
            <h3 className="mb-2">4. Apache (.htaccess)</h3>
            <div className="bg-muted p-3 rounded-lg overflow-x-auto">
              <pre className="text-xs">
{`<Files "sw.js">
  Header set Content-Type "application/javascript"
  Header set Service-Worker-Allowed "/"
</Files>`}
              </pre>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5" />
            Требования для Service Worker
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 shrink-0" />
              <span><strong>HTTPS</strong> - обязательно (кроме localhost)</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 shrink-0" />
              <span><strong>MIME тип</strong> - application/javascript</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 shrink-0" />
              <span><strong>Scope</strong> - файл должен быть в корне или выше</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 mt-0.5 text-green-500 shrink-0" />
              <span><strong>Не в iframe</strong> - полноценное окно браузера</span>
            </li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="w-5 h-5" />
            Готовые файлы для скачивания
          </CardTitle>
          <CardDescription>
            Скопируйте эти файлы в ваш проект
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="bg-muted p-3 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <code className="text-sm">sw.js</code>
              <Code2 className="w-4 h-4 text-muted-foreground" />
            </div>
            <p className="text-xs text-muted-foreground">
              Service Worker файл - см. вкладку "Code"
            </p>
          </div>

          <div className="bg-muted p-3 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <code className="text-sm">index.html</code>
              <Code2 className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="mt-2 bg-background p-2 rounded text-xs overflow-x-auto">
              <pre>
{`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>PWA with Service Worker</title>
</head>
<body>
  <script>
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then(reg => console.log('SW registered', reg))
        .catch(err => console.log('SW error', err));
    }
  </script>
</body>
</html>`}
              </pre>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Проверка работы</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>После развертывания:</p>
          <ol className="list-decimal list-inside space-y-1 ml-2">
            <li>Откройте DevTools → Application → Service Workers</li>
            <li>Убедитесь что Service Worker активен</li>
            <li>Перейдите в Cache Storage - должны появиться кешированные ресурсы</li>
            <li>Включите офлайн режим и обновите страницу - она должна загрузиться</li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
