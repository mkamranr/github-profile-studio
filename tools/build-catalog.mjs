#!/usr/bin/env node
/**
 * Build-time only: generates public/data/technologies.json and copies the
 * matching Simple Icons SVGs into public/assets/icons/{technologies,social}.
 *
 * Production servers never run this script. Usage:
 *   npm i simple-icons            (in any scratch folder)
 *   node tools/build-catalog.mjs /path/to/node_modules/simple-icons
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const siDir = process.argv[2];
if (!siDir) { console.error('Pass the simple-icons package path.'); process.exit(1); }

const data = JSON.parse(fs.readFileSync(path.join(siDir, 'data/simple-icons.json'), 'utf8'));
const bySlug = new Map(data.map(i => [i.slug, i]));

// Entries Simple Icons no longer ships (trademark removals). They get a
// lettered fallback icon in the UI and a plain badge in the README.
const MANUAL = {
  java: ['Java', 'ED8B00'], csharp: ['C#', '512BD4'], matlab: ['MATLAB', 'E16737'],
  mssql: ['SQL Server', 'CC2927'], aws: ['AWS', 'FF9900'], azure: ['Azure', '0078D4'],
  vscode: ['VS Code', '007ACC'], visualstudio: ['Visual Studio', '5C2D91'],
  langgraph: ['LangGraph', '1C3C3C'], llamaindex: ['LlamaIndex', '6B4FBB'], vllm: ['vLLM', '30A2FF'],
  azuredevops: ['Azure DevOps', '0078D7'], awslambda: ['AWS Lambda', 'FF9900'],
  powerbi: ['Power BI', 'F2C811'], tableau: ['Tableau', 'E97627'], oracle: ['Oracle', 'F80000'],
  photoshop: ['Photoshop', '31A8FF'], illustrator: ['Illustrator', 'FF9A00'], xd: ['Adobe XD', 'FF61F6'],
  premierepro: ['Premiere Pro', '9999FF'], aftereffects: ['After Effects', '9999FF'],
  dynamodb: ['DynamoDB', '4053D6'], cosmosdb: ['Cosmos DB', '0078D4'], seaborn: ['Seaborn', '4C72B0'],
  matplotlib: ['Matplotlib', '11557C'], chromadb: ['Chroma', 'FF6446'], pinecone: ['Pinecone', '1C17FF'],
  crewai: ['CrewAI', 'FF5A50'], playwright: ['Playwright', '2EAD33'], powershell: ['PowerShell', '5391FE'],
  openai: ['OpenAI', '412991'], heroku: ['Heroku', '430098'], slack: ['Slack', '4A154B'],
  reactnative: ['React Native', '61DAFB'], windows: ['Windows', '0078D4'], grpc: ['gRPC', '244C5A'],
  xamarin: ['Xamarin', '3498DB'], sonarqube: ['SonarQube', '4E9BCD'], canva: ['Canva', '00C4CC'],
};

const CATEGORIES = {
  'programming-language': ['python','javascript','typescript','php','java','csharp','cplusplus','c','go','rust','ruby','swift','kotlin','dart','r','matlab','scala','elixir','lua','perl','haskell','clojure','julia','fortran','ocaml','zig','nim','crystal','erlang','apachegroovy','gnubash','powershell','solidity','coffeescript','elm','purescript','racket','gleam','mojo','v','ada','rescript','webassembly','assemblyscript','octave','cobol','fsharp','commonlisp','scheme','d','vala','odin','hack','pascal'],
  frontend: ['react','angular','vuedotjs','svelte','nextdotjs','nuxt','html5','css','bootstrap','tailwindcss','jquery','gatsby','remix','astro','solid','qwik','preact','alpinedotjs','emberdotjs','lit','stencil','redux','mobx','reactquery','reactrouter','threedotjs','d3','chartdotjs','mui','chakraui','antdesign','shadcnui','radixui','styledcomponents','sass','less','postcss','storybook','htmx','gsap','framer','ionic','electron','tauri','quasar','vuetify','daisyui','bulma','vite','webpack','babel','eslint','prettier','turborepo','esbuild','rollupdotjs','swc','biome','zod','pwa','webgl','primevue','backbonedotjs','handlebarsdotjs','pug','svg'],
  backend: ['nodedotjs','express','laravel','symfony','django','flask','fastapi','dotnet','springboot','nestjs','rubyonrails','phoenixframework','koa','fastify','hapi','adonisjs','strapi','graphql','apollographql','prisma','sequelize','typeorm','sqlalchemy','celery','rabbitmq','apachekafka','socketdotio','gin','quarkus','micronaut','ktor','codeigniter','cakephp','livewire','inertia','drupal','wordpress','ghost','directus','firebase','appwrite','pocketbase','hasura','trpc','deno','bun','swagger','openapiinitiative','jsonwebtokens','auth0','stripe','spring','hibernate','gradle','apachemaven','composer','npm','pnpm','yarn','grpc','nats','mqtt','drizzle','mongoose'],
  'ai-ml': ['pytorch','tensorflow','keras','scikitlearn','opencv','huggingface','langchain','langgraph','llamaindex','vllm','ollama','numpy','pandas','scipy','jupyter','plotly','anaconda','mlflow','openai','anthropic','claude','googlegemini','nvidia','onnx','streamlit','gradio','weightsandbiases','kaggle','polars','apachespark','databricks','dask','ray','lightning','spacy','dvc','kubeflow','milvus','mistralai','meta','replicate','perplexity','deepseek','jax','matplotlib','seaborn','chromadb','pinecone','crewai','googlecolab','tableau','powerbi','apacheairflow','dbt','metabase','grafana'],
  database: ['mysql','postgresql','mssql','mongodb','redis','sqlite','elasticsearch','qdrant','neo4j','apachecassandra','mariadb','oracle','apachecouchdb','dynamodb','cosmosdb','supabase','planetscale','cockroachlabs','influxdb','clickhouse','snowflake','timescale','duckdb','couchbase','surrealdb','neon','turso','valkey','memcached','scylladb','realm','opensearch','apachehive','apachehbase','meilisearch','typesense','algolia','firebase'],
  'cloud-devops': ['docker','githubactions','gitlab','jenkins','aws','azure','googlecloud','terraform','ansible','nginx','apache','kubernetes','helm','argo','prometheus','circleci','travisci','vercel','netlify','heroku','digitalocean','cloudflare','akamai','vagrant','packer','pulumi','podman','rancher','redhatopenshift','istio','consul','vault','datadog','sentry','newrelic','splunk','elasticstack','logstash','kibana','render','railway','flydotio','hetzner','ovh','openstack','cpanel','sonar','dependabot','renovate','bitbucket','azuredevops','buildkite','serverless','minio','saltproject','puppet','chef','k3s','opentelemetry','awslambda','traefikproxy','caddy','envoyproxy','linux','ubuntu','debian','archlinux','fedora','redhat','alpinelinux','centos','freebsd','windows','macos','cloudflareworkers','supabase','firebase','githubpages','dockercompose'],
  mobile: ['android','ios','flutter','expo','capacitor','jetpackcompose','swift','kotlin','xamarin','fastlane','appium','androidstudio','xcode','reactnative'],
  testing: ['jest','mocha','cypress','playwright','selenium','puppeteer','vitest','testinglibrary','pytest','junit5','cucumber','k6','chai','jasmine','vitest','postman','insomnia','phpunit','sonarqube','codecov','mockserviceworker'],
  tools: ['git','github','gitlab','vscode','visualstudio','postman','figma','jira','blender','notion','slack','trello','confluence','intellijidea','pycharm','webstorm','phpstorm','datagrip','rider','clion','goland','neovim','vim','sublimetext','zsh','windowsterminal','iterm2','obsidian','inkscape','gimp','sketch','miro','clickup','asana','linear','homebrew','chocolatey','jetbrains','cursor','zedindustries','warp','tmux','googlechrome','firefoxbrowser','brave','wireshark','burpsuite','kalilinux','metasploit','hackthebox','tryhackme','owasp','virtualbox','vmware','raspberrypi','arduino','dbeaver','ngrok','curl','latex','overleaf','markdown','readthedocs','sphinx','docusaurus','hugo','jekyll','eleventy','shopify','webflow','mermaid','diagramsdotnet','photoshop','illustrator','xd','premierepro','aftereffects','canva','davinciresolve','obsstudio','githubcopilot','gitkraken','sourcetree','zoom','discord','stackoverflow','leetcode','codeforces','hackerrank','codechef','replit','codesandbox','codepen','gitpod','unity','unrealengine','godotengine','gamemaker','threedotjs','pixijs','phaser'],
};

// Popular defaults shown first in the picker
const POPULAR = ['python','javascript','typescript','react','nodedotjs','php','laravel','docker','git','mysql','postgresql','tailwindcss','java','go','rust','nextdotjs','vuedotjs','django','fastapi','aws','linux','pytorch','tensorflow','mongodb','redis','kubernetes','figma','vscode','github','html5','css'];

const outIcons = path.join(root, 'public/assets/icons/technologies');
fs.mkdirSync(outIcons, { recursive: true });

const items = [];
const seen = new Set();
const missing = [];
for (const [category, slugs] of Object.entries(CATEGORIES)) {
  for (const slug of slugs) {
    if (seen.has(slug)) continue;
    const si = bySlug.get(slug);
    const manual = MANUAL[slug];
    if (!si && !manual) { missing.push(slug); continue; }
    seen.add(slug);
    let icon = null;
    if (si) {
      icon = `${slug}.svg`;
      fs.copyFileSync(path.join(siDir, 'icons', icon), path.join(outIcons, icon));
    }
    items.push({
      id: slug,
      name: si ? si.title : manual[0],
      category,
      icon,                       // local icon file or null (lettered fallback)
      logo: si ? slug : null,     // Simple Icons / Shields.io logo slug
      color: '#' + (si ? si.hex : manual[1]),
      popular: POPULAR.includes(slug),
    });
  }
}

const categories = [
  { id: 'programming-language', name: 'Languages' },
  { id: 'frontend', name: 'Frontend' },
  { id: 'backend', name: 'Backend' },
  { id: 'ai-ml', name: 'AI / ML & Data' },
  { id: 'database', name: 'Databases' },
  { id: 'cloud-devops', name: 'Cloud & DevOps' },
  { id: 'mobile', name: 'Mobile' },
  { id: 'testing', name: 'Testing' },
  { id: 'tools', name: 'Tools' },
];

fs.writeFileSync(path.join(root, 'public/data/technologies.json'),
  JSON.stringify({ version: 1, categories, items }));

// Social + donation icons
const SOCIAL = ['github','x','facebook','instagram','youtube','tiktok','discord','reddit','medium','devdotto','hashnode','stackoverflow','twitch','telegram','whatsapp','gmail','githubsponsors','buymeacoffee','kofi','patreon','opencollective','paypal','mastodon','bluesky','threads','codepen','leetcode','kaggle','spotify','lastdotfm','behance','dribbble','substack','rss','googlechrome'];
const outSocial = path.join(root, 'public/assets/icons/social');
fs.mkdirSync(outSocial, { recursive: true });
for (const s of SOCIAL) {
  if (bySlug.has(s)) fs.copyFileSync(path.join(siDir, 'icons', s + '.svg'), path.join(outSocial, s + '.svg'));
  else console.warn('social icon missing:', s);
}

console.log(`technologies: ${items.length} (${items.filter(i => i.icon).length} with icons)`);
if (missing.length) console.log('skipped (not in Simple Icons and no manual entry):', missing.join(', '));
