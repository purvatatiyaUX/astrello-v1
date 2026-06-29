import fs from 'node:fs';
import path from 'node:path';
import DCRuntime from '@/components/DCRuntime';

function getHtml() {
  return fs.readFileSync(path.join(process.cwd(), 'app', '_content', 'home.html'), 'utf8');
}

export default function HomePage() {
  return (
    <>
      <div id="page-home" dangerouslySetInnerHTML={{ __html: getHtml() }} />
      <DCRuntime name="home" />
    </>
  );
}
