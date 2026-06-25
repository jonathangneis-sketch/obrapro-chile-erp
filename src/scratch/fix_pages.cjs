const fs = require('fs');
const path = require('path');

const pages = [
  "empresa/perfil",
  "empresa/sucursales",
  "empresa/documentos",
  "crm/pipeline",
  "crm/clientes",
  "crm/contratos",
  "legal/permisos-dom",
  "legal/expediente",
  "legal/recepciones",
  "legal/ito",
  "rrhh/trabajadores",
  "rrhh/contratos",
  "rrhh/vacaciones",
  "rrhh/finiquitos",
  "rrhh/sence",
  "configuracion/integraciones"
];

const basePath = path.join(__dirname, '..', '..', 'src', 'app', 'dashboard');

pages.forEach(p => {
  const parts = p.split('/');
  const moduleName = parts.pop();
  
  const filePath = path.join(basePath, ...parts, moduleName, 'page.tsx');
  
  let content = fs.readFileSync(filePath, 'utf8');
  
  const oldClass = `class LocalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-red-50 text-red-700 rounded-md border border-red-200">
          <h2 className="font-bold text-lg">Error en el módulo</h2>
          <p className="text-sm">{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}`;

  const newClass = `interface ErrorBoundaryProps { children: React.ReactNode; }
interface ErrorBoundaryState { hasError: boolean; error: Error | null; }

class LocalErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-red-50 text-red-700 rounded-md border border-red-200">
          <h2 className="font-bold text-lg">Error en el módulo</h2>
          <p className="text-sm">{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}`;

  content = content.replace(oldClass, newClass);
  fs.writeFileSync(filePath, content);
  console.log('Fixed:', filePath);
});
