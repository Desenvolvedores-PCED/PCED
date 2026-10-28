import{_ as e,f as t,g as n,h as r,i,m as a,n as o,p as s,r as c,s as l,t as u,u as d}from"./common-DnTbzoIf.js";import{n as f,r as p,t as ee}from"./PcedDataService-Clx9QywZ.js";import{n as m,r as h,t as g}from"./RegistrationService-CJjZ_boI.js";var _=`M8 5v14l11-7z`,te=`M7 5h4v14H7zM13 5h4v14h-4z`,v=class e extends h{constructor(e,{router:t,onAskAssistant:n=()=>{},simulatorUrl:r}={}){super(e,{router:t,openClass:`open`,closeSelector:`#fieldDrawerCloseBtn`}),this.onAskAssistant=n,this.simulatorUrl=r||(e=>`rv.html?campo=${encodeURIComponent(e)}`),this.field=null}onMount(){super.onMount(),this.track(this.router.on(`toggle-audio`,t=>e.toggleAudio(t))),this.track(this.router.on(`open-simulator`,()=>this.openSimulator())),this.track(this.router.on(`ask-ai-field`,()=>{this.field&&this.onAskAssistant(this.field)}))}show(t){let n=this.find(`#drawerFieldTitle`),r=this.find(`#drawerFieldSubtitle`),i=this.find(`#drawerFieldContent`);n&&i&&(this.field=t,n.textContent=t.nome,r&&(r.textContent=`${t.operador} • ${t.municipio} • Bacia do Recôncavo`),d(i,e.template(t)),e.applyBarHeights(i,t.anpData.historicoProducao12m),this.open())}openSimulator(){this.field&&(this.close(),window.location.href=this.simulatorUrl(this.field.id))}static barHeights(e){let t=Math.max(...e,1);return e.map(e=>Math.max(e/t*100,15))}static applyBarHeights(t,n){let r=e.barHeights(n);t.querySelectorAll(`.production-bar`).forEach((e,t)=>{e.style.setProperty(`--bar-height`,`${r[t]}%`)})}static toggleAudio(e){let t=e.getAttribute(`aria-pressed`)!==`true`;e.setAttribute(`aria-pressed`,String(t)),e.setAttribute(`aria-label`,t?`Pausar entrevista`:`Reproduzir entrevista`),e.querySelector(`path`)?.setAttribute(`d`,t?te:_),e.classList.toggle(`is-playing`,t)}static template(e){let t=e.anpData,n=e.logistica,r=e.midia.entrevistaExpert,i=e.midia.depoimentoTrabalhador;return s`
      <!-- Dados oficiais da ANP -->
      <div>
        <div class="drawer-section-head">
          <h4 class="drawer-title">Painel de Produção & BI ANP (Dados Atualizados)</h4>
          <span class="badge badge-opc">Fonte Oficial: ANP / BDEP</span>
        </div>

        <div class="field-stat-grid">
          <div class="stat-box">
            <div class="stat-val">${t.producaoOleoBblDia}</div>
            <div class="stat-lbl">Óleo (bbl/dia)</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${t.producaoGasMilM3Dia}</div>
            <div class="stat-lbl">Gás (mil m³/d)</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${t.pocosAtivos}</div>
            <div class="stat-lbl">Poços Ativos</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${t.bswMedio}%</div>
            <div class="stat-lbl">BSW Médio (Água)</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${t.grauApi}°</div>
            <div class="stat-lbl">Grau API</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${t.profundidadeMediaM} m</div>
            <div class="stat-lbl">Profundidade Média</div>
          </div>
        </div>
      </div>

      <!-- Histórico de produção dos últimos 12 meses (alturas aplicadas depois, via CSSOM) -->
      <div class="production-chart">
        <div class="production-chart-head">
          <span class="production-chart-title">Evolução da Produção (Últimos 12 Meses)</span>
          <span class="production-chart-trend">Estável (+1.8%)</span>
        </div>
        <div class="production-bars">
          ${t.historicoProducao12m.map((e,t)=>s`
              <div class="production-bar-col">
                <div class="production-bar" title="${e}"></div>
                <span class="production-bar-label">M${t+1}</span>
              </div>
            `)}
        </div>
      </div>

      <!-- Quem opera e trabalha no campo -->
      <div class="drawer-card">
        <h4 class="drawer-title drawer-title-tight">Quem Opera e Trabalha no Campo</h4>
        <div class="drawer-info">
          <p><strong>Concessionário / Operador:</strong> ${e.operador}</p>
          <p><strong>Logística de Escoamento:</strong> ${n.escoamento}</p>
          <p><strong>Instalações de Superfície:</strong> ${n.instalacoes}</p>
          <p><strong>Equipe Operacional:</strong> ${n.equipeLocal}</p>
          <p class="drawer-info-spaced">
            <strong>Grupos de Pesquisa & Instituições:</strong>
            ${n.pesquisaInstituicoes.map(e=>s`<span class="badge badge-method badge-inline">${e}</span>`)}
          </p>
        </div>
      </div>

      <!-- Acervo científico (papers, TCCs, teses) -->
      <div>
        <h4 class="drawer-title drawer-title-spaced">
          Acervo Científico & Produção Acadêmica do Campo (${e.academicPapers.length})
        </h4>
        ${e.academicPapers.map(e=>s`
            <div class="academic-paper-card">
              <h5>${e.titulo}</h5>
              <div class="paper-meta">
                <strong>${e.tipo}</strong> • ${e.autor} (${e.ano}) • ${e.instituicao}
              </div>
              <p class="paper-summary">${e.resumo}</p>
            </div>
          `)}
      </div>

      <!-- Entrevista e depoimento de campo -->
      <div>
        <h4 class="drawer-title drawer-title-spaced">Entrevistas de Experts & Depoimentos de Campo</h4>

        <div class="audio-player-card">
          <button
            type="button"
            class="audio-play-btn"
            data-action="toggle-audio"
            aria-label="Reproduzir entrevista"
            aria-pressed="false"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${_}" /></svg>
          </button>
          <div class="audio-waveform-wrapper">
            <div class="audio-info">
              <span class="audio-title">${r.entrevistado}</span>
              <span class="audio-time">${r.duracao}</span>
            </div>
            <div class="audio-progress-bar">
              <div class="audio-progress-fill"></div>
            </div>
            <div class="audio-theme">${r.tema}</div>
          </div>
        </div>

        <div class="drawer-quote">"${r.trechoTranscricao}"</div>

        <div class="drawer-testimonial">
          <div class="drawer-testimonial-author">
            Depoimento: ${i.autor} (${i.tempoAtuacao})
          </div>
          <div class="drawer-testimonial-text">"${i.depoimento}"</div>
        </div>
      </div>

      <!-- Ações rápidas -->
      <div class="drawer-actions">
        ${e.rvDisponivel?s`<button type="button" class="btn btn-primary btn-grow" data-action="open-simulator">
                Abrir no Simulador 3D / RV
              </button>`:s`<button type="button" class="btn btn-secondary btn-grow" disabled>
                RV em Desenvolvimento
              </button>`}
        <button type="button" class="btn btn-cyan" data-action="ask-ai-field">Consultar IA</button>
      </div>
    `}},y=class{constructor(){this.category=`all`,this.method=`all`}setCategory(e){return this.category=e||`all`,this}setMethod(e){return this.method=e||`all`,this}matches(e){return!(this.category!==`all`&&e.tipo!==this.category||this.method!==`all`&&e.metodoElevacao!==this.method)}count(e){return e.filter(e=>this.matches(e)).length}},b={oleo:`badge-oil`,gas:`badge-gas`,transicao:`badge-transition`,opc:`badge-opc`},x=new Set([`quiambina`,`mamoeiro`]),ne=class extends e{constructor(e,{fields:t,map:n,drawer:r}){super(e),this.fields=t,this.map=n,this.drawer=r,this.filter=new y,this.layers={faults:!0,pipelines:!0,opc:!0,environment:!0},this.selectedId=null}onMount(){this.quickList=this.find(`#fieldsQuickList`),this.counter=this.find(`#visibleFieldsCounter`),this.map.render(this.fields),this.map.onSelect(e=>this.select(e)),this.renderQuickList(),this.bindPills(`[data-filter]`,e=>this.filter.setCategory(e.dataset.filter)),this.bindPills(`[data-method]`,e=>this.filter.setMethod(e.dataset.method)),this.findAll(`.map-layer-btn[data-layer]`).forEach(e=>this.listen(e,`click`,()=>this.toggleLayer(e))),this.listen(this.quickList,`click`,e=>{let t=e.target.closest(`.field-quick-item[data-field-id]`);t&&this.select(t.dataset.fieldId)})}onUnmount(){this.map.destroy()}bindPills(e,t){let n=this.findAll(`.category-pill${e}`);n.forEach(e=>this.listen(e,`click`,()=>{n.forEach(e=>e.classList.remove(`active`)),e.classList.add(`active`),t(e),this.applyFilter()}))}applyFilter(){this.map.updateVisibility(e=>this.filter.matches(e)),this.counter&&(this.counter.textContent=`${this.filter.count(this.fields)} de ${this.fields.length} campos`)}toggleLayer(e){let t=e.dataset.layer;this.layers[t]=!this.layers[t],e.classList.toggle(`active`,this.layers[t]),this.map.setLayerVisible(t,this.layers[t])}renderQuickList(){this.quickList&&d(this.quickList,s`${this.fields.map(e=>{let t=x.has(e.id);return s`
          <div
            class="field-quick-item${this.selectedId===e.id?` active`:``}${t?``:` is-standby`}"
            data-field-id="${e.id}"
            id="sidebar-item-${e.id}"
            style="${t?`cursor: pointer;`:`opacity: 0.65; cursor: default;`}"
            title="${t?`Clique para abrir detalhes e simulador RV`:`Campo em fase de consolidação de dados técnicos.`}"
          >
            <div class="field-quick-info">
              <h4>${e.nome}</h4>
              <p>${e.operador} • ${e.municipio}</p>
            </div>
            <div class="field-quick-badges">
              ${t?s`<span class="badge" style="background: rgba(16, 185, 129, 0.2); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.4);">● Ativo</span>`:s`<span class="badge" style="background: rgba(255, 255, 255, 0.05); color: var(--text-dim); border: 1px solid var(--border-subtle);">Em estruturação</span>`}
              <span class="badge ${b[e.tipo]||b.oleo}"
                >${String(e.tipo).toUpperCase()}</span
              >
              <span class="badge badge-method">${e.metodoElevacao}</span>
            </div>
          </div>
        `})}`)}select(e){if(!x.has(e))return;let t=this.fields.find(t=>t.id===e);t&&(this.selectedId=e,this.map.highlight(e),this.findAll(`.field-quick-item`).forEach(t=>t.classList.toggle(`active`,t.dataset.fieldId===e)),this.drawer.show(t))}};function S(e,r){return t(e).replace(/\*\*(.+?)\*\*/g,`<strong>$1</strong>`).replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,;:!?]|$)/g,`$1<em>$2</em>`).replace(/\[(\d{1,2})\]/g,(e,i)=>{let a=r.get(i);if(!a)return e;let o=t(a.titulo),s=a.url?n(a.url,``):``;return s?`<a class="ai-cite" href="${t(s)}" title="${o}">${i}</a>`:`<span class="ai-cite" title="${o}">${i}</span>`})}function re(e,t=[]){let n=new Map((t||[]).map(e=>[String(e.n),e])),r=[],i=null,o=()=>{i&&r.push(`</${i}>`),i=null};for(let t of String(e??``).split(`
`)){let e=t.trim(),a=e.match(/^[-*•]\s+(.*)$/),s=e.match(/^\d+[.)]\s+(.*)$/);if(a||s){let e=a?`ul`:`ol`;i!==e&&(o(),r.push(`<${e}>`),i=e),r.push(`<li>${S((a||s)[1],n)}</li>`)}else e?(o(),r.push(`<p>${S(e.replace(/^#{1,6}\s+/,``),n)}</p>`)):o()}return o(),a(r.join(``))}function ie(e){return new Set([...String(e).matchAll(/\[(\d{1,2})\]/g)].map(e=>e[1]))}var C=`https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit`,w=a(`<span class="ai-typing" aria-label="O assistente está escrevendo"><span></span><span></span><span></span></span>`),T=class t extends e{constructor(e,{service:t,toggleButton:n=null}){super(e),this.service=t,this.toggleBtn=n,this.isOpen=!1,this.busy=!1,this.history=[],this.captchaToken=``,this.captchaWidget=null,this.configLoaded=!1}onMount(){this.messages=this.find(`#aiChatMessages`),this.form=this.find(`#aiChatForm`),this.input=this.find(`#aiChatInput`),this.sendBtn=this.find(`#aiChatSend`),this.captchaBox=this.find(`#aiCaptcha`),this.listen(this.toggleBtn,`click`,()=>this.isOpen?this.close():this.open()),this.listen(this.find(`#aiChatCloseBtn`),`click`,()=>this.close()),this.listen(this.form,`submit`,e=>{e.preventDefault(),this.submitInput()}),this.findAll(`.ai-quick-btn`).forEach(e=>this.listen(e,`click`,()=>this.ask(e.textContent.trim())))}open(){this.isOpen=!0,this.root.classList.add(`open`),this.toggleBtn?.setAttribute(`aria-expanded`,`true`),this.input?.focus(),this.loadConfig()}close(){this.isOpen=!1,this.root.classList.remove(`open`),this.toggleBtn?.setAttribute(`aria-expanded`,`false`)}async loadConfig(){if(!this.configLoaded){this.configLoaded=!0;try{let e=await this.service.fetchConfig();e.iaAtiva||this.appendNotice(`Modo de demonstração: a IA ainda não foi ativada neste servidor. Por enquanto, mostro os trechos da base mais relevantes para cada pergunta.`),e.turnstileSiteKey&&this.setupCaptcha(e.turnstileSiteKey)}catch(e){console.error(e)}}}setupCaptcha(e){if(!this.captchaBox)return;this.captchaBox.hidden=!1;let t=()=>{this.captchaWidget=window.turnstile.render(this.captchaBox,{sitekey:e,theme:document.documentElement.dataset.theme===`light`?`light`:`dark`,callback:e=>{this.captchaToken=e},"expired-callback":()=>{this.captchaToken=``}})};if(window.turnstile){t();return}let n=document.createElement(`script`);n.src=C,n.async=!0,n.addEventListener(`load`,t),document.head.appendChild(n)}resetCaptcha(){this.captchaToken=``,this.captchaWidget!==null&&window.turnstile&&window.turnstile.reset(this.captchaWidget)}submitInput(){if(!this.input)return;let e=this.input.value.trim();e&&!this.busy&&(this.input.value=``,this.ask(e))}setBusy(e){this.busy=e,this.input&&(this.input.disabled=e),this.sendBtn&&(this.sendBtn.disabled=e)}appendUserMessage(e){this.messages.appendChild(l(`div`,{className:`ai-msg ai-msg-user`,text:e})),this.scrollToEnd()}appendNotice(e){let t=l(`div`,{className:`ai-msg ai-msg-bot`});t.appendChild(l(`span`,{className:`ai-msg-notice`,text:e})),this.messages.appendChild(t),this.scrollToEnd()}scrollToEnd(){this.messages.scrollTop=this.messages.scrollHeight}static renderSources(e,{withExcerpt:t=!1,citedOnly:r=null}={}){let i=r?e.filter(e=>r.has(String(e.n))):e;if(!i.length)return null;let a=l(`div`,{className:`ai-sources`}),o=l(`div`,{className:`ai-sources-title`,text:t?`Trechos da base:`:`Fontes:`}),s=document.createElement(`ol`);return i.forEach(e=>{let r=document.createElement(`li`);r.value=Number(e.n)||0;let i=e.url?n(e.url,``):``;if(i){let t=l(`a`,{text:e.titulo});t.href=i,r.appendChild(t)}else r.appendChild(document.createTextNode(e.titulo));t&&e.trecho&&r.appendChild(l(`span`,{className:`ai-source-excerpt`,text:e.trecho})),s.appendChild(r)}),a.append(o,s),a}async ask(e){if(this.busy||!this.messages)return;this.open(),this.appendUserMessage(e),this.setBusy(!0);let n=l(`div`,{className:`ai-msg ai-msg-bot`});d(n,w),this.messages.appendChild(n),this.scrollToEnd();let r=``,i=[],a=`ok`,o=(e,{error:t=!1}={})=>{n.textContent=``,t&&n.classList.add(`ai-msg-error`),n.appendChild(l(`span`,{className:`ai-msg-notice`,text:e}))},s=e=>{let r=t.renderSources(i,e);r&&n.appendChild(r)};try{await this.service.ask({pergunta:e,historico:this.history,captcha:this.captchaToken},e=>{switch(e.type){case`sources`:i=Array.isArray(e.sources)?e.sources:[];break;case`delta`:r+=e.text,d(n,re(r,i));break;case`done`:{let e=ie(r);s({citedOnly:e.size?e:null});break}case`degraded`:a=`degraded`,o(e.message),s({withExcerpt:!0});break;case`refusal`:a=`refusal`,o(e.message);break;case`error`:a=`error`,o(e.message,{error:!0})}this.scrollToEnd()})}catch(e){console.error(e),a=`error`,o(e.message||`Não foi possível falar com o assistente agora.`,{error:!0})}finally{this.resetCaptcha(),this.setBusy(!1),this.input?.focus(),this.scrollToEnd()}a===`ok`&&r&&(this.history.push({role:`user`,content:e},{role:`assistant`,content:r}),this.history=this.history.slice(-12))}},E=class extends h{constructor(e,t){super(e,{router:t,openAction:`open-legal`,closeSelector:`#legalModalClose, #legalModalAccept`}),this.instrument=null}setInstrument(e){this.instrument=e}onOpen(){let e=this.find(`#legalModalBody`);if(!e||!this.instrument)return;let{titulo:t,versao:n,artigos:r}=this.instrument;d(e,s`
        <div class="legal-summary">
          <h4 class="legal-summary-title">${t}</h4>
          <p class="legal-summary-version">${n}</p>
        </div>

        <div class="legal-articles">
          ${r.map(e=>s`
              <div>
                <strong class="legal-article-num">${e.num}:</strong>
                <p class="legal-article-text">${e.texto}</p>
              </div>
            `)}
        </div>
      `)}},D=class extends e{render(e){this.root&&d(this.root,s`${e.thematicModules.map((e,t)=>s`
          <div class="card-glass module-card">
            <details class="module-details">
              <summary class="module-summary">
                <div class="module-heading">
                  <div class="module-index">${t+1}</div>
                  <div>
                    <h4 class="module-title">${e.titulo}</h4>
                    <p class="module-summary-text">${e.resumo}</p>
                  </div>
                </div>
                <span class="module-expand">Expandir ▾</span>
              </summary>
              <div class="module-body">
                <h5 class="module-topics-title">Tópicos e Aplicação Prática no Campo Escola:</h5>
                <ul class="module-topics">
                  ${e.topicos.map(e=>s`<li>${e}</li>`)}
                </ul>
              </div>
            </details>
          </div>
        `)}`)}},O=class extends e{render(e){this.root&&d(this.root,s`${e.regulatoryMilestones.map((e,t)=>s`
          <div class="card-glass milestone-card">
            <div class="milestone-head">
              <div class="milestone-heading">
                <div class="milestone-index">${t+1}</div>
                <div>
                  <span class="badge badge-opc milestone-phase">${e.fase}</span>
                  <h4 class="milestone-title">${e.titulo}</h4>
                </div>
              </div>
              <div class="milestone-meta">
                <span class="milestone-deadline">Prazo Médio: ${e.prazoMedio}</span>
                <div class="milestone-agency">${e.orgao}</div>
              </div>
            </div>
            <p class="milestone-desc">${e.descricao}</p>
            <div class="milestone-deliverables">
              ${e.entregaveis.map(e=>s`<span class="badge badge-method">${e}</span>`)}
            </div>
          </div>
        `)}`)}},k=class extends e{constructor(e,t){super(e),this.registration=t}onMount(){this.listen(this.root,`click`,e=>{let t=e.target.closest(`[data-demand-id]`);t&&!t.disabled&&this.expressInterest(t)})}render(e){this.root&&d(this.root,s`${e.collaborationDemands.map(e=>s`
          <div class="card-glass demand-card">
            <div class="demand-head">
              <div>
                <span class="badge badge-transition demand-category">${e.categoria}</span>
                <h4 class="demand-title">${e.titulo}</h4>
                <p class="demand-author">Postado por: ${e.autor}</p>
              </div>
              <span class="badge badge-oil">${e.status}</span>
            </div>
            <p class="demand-desc">${e.descricao}</p>
            <div class="demand-footer">
              <span class="demand-count">
                <span data-interest-count>${e.interessados}</span> grupos interessados
              </span>
              <button type="button" class="btn btn-outline btn-sm" data-demand-id="${e.id}">
                Manifestar Interesse
              </button>
            </div>
          </div>
        `)}`)}async expressInterest(e){e.disabled=!0;try{let t=await this.registration.expressInterest(e.dataset.demandId),n=e.closest(`.demand-card`)?.querySelector(`[data-interest-count]`);n&&(n.textContent=String(t.interessados)),e.textContent=`Interesse registrado`}catch(t){console.error(t),e.disabled=!1,alert(i(t.body)||`Não foi possível registrar o interesse agora. Tente novamente.`)}}},A=[{key:`geologiaSelo`,label:`Geologia/Selo`},{key:`viabilidadeTecnica`,label:`Engenharia`},{key:`superficieDutos`,label:`Superfície`},{key:`meioAmbiente`,label:`Meio Ambiente`},{key:`segurancaRiscos`,label:`Segurança`},{key:`aspectosSociais`,label:`Social`},{key:`economiaCapex`,label:`Economia`},{key:`regulacaoMarco`,label:`Regulação`}],j=Object.freeze({geologiaSelo:90,viabilidadeTecnica:85,superficieDutos:80,meioAmbiente:90,segurancaRiscos:85,aspectosSociais:75,economiaCapex:70,regulacaoMarco:80}),M=1500,N=800,P=70,F=50,I=class e{constructor({technologies:e,fields:t,selectedField:n=`miranga`,weights:r=j}){this.technologies=e,this.fields=t,this.selectedField=n,this.weights={...r}}setWeight(e,t){this.weights[e]=t}selectField(e){this.selectedField=e}get field(){return this.fields.find(e=>e.id===this.selectedField)}static adjustCriteria(e,t){let n=t?t.anpData.profundidadeMediaM:M,r=!!t&&t.tipo===`gas`,i={...e.criteriosBase};return e.id===`ccus`&&n<N&&(i.geologiaSelo-=25,i.viabilidadeTecnica-=20),e.id===`ugs`&&r&&(i.superficieDutos=98,i.viabilidadeTecnica=96),i}static weightedScore(e,t){let n=0,r=0;for(let i of Object.keys(t)){let a=t[i]??F;n+=(e[i]??P)*a,r+=a}return r>0?Math.round(n/r):0}compute(){let t=this.field;return this.technologies.map(n=>{let r=e.adjustCriteria(n,t);return{...n,finalScore:e.weightedScore(r,this.weights),adjustedCriteria:r}}).sort((e,t)=>t.finalScore-e.finalScore)}static scoreBand(e){return e>=80?`high`:e>=70?`mid`:`low`}static rankLabel(e){return e===0?`1º · Recomendação Principal`:e===1?`2º · Alternativa`:e===2?`3º · Alternativa`:`${e+1}ª Posição`}},L=420,R=400,z=L/2,B=R/2,V=140,H=[.2,.4,.6,.8,1],U=[{fill:`rgba(16, 185, 129, 0.25)`,stroke:`var(--color-emerald)`,fallback:`Top 1`},{fill:`rgba(245, 158, 11, 0.2)`,stroke:`var(--color-primary)`,fallback:`Top 2`}],W=class e{constructor(e){this.container=e}static point(e,t){let n=e*(Math.PI*2/A.length)-Math.PI/2;return[z+Math.cos(n)*t,B+Math.sin(n)*t]}render(t){if(!this.container)return;let n=t.slice(0,2),r=H.map(e=>s`<circle
          cx="${z}"
          cy="${B}"
          r="${V*e}"
          fill="none"
          class="radar-grid"
          stroke-width="1"
        />`),i=A.map((t,n)=>{let[r,i]=e.point(n,V),[a,o]=e.point(n,162);return s`
        <line x1="${z}" y1="${B}" x2="${r}" y2="${i}" class="radar-axis" stroke-width="1" />
        <text
          x="${a}"
          y="${o+4}"
          font-family="var(--font-mono)"
          font-size="9"
          class="radar-label"
          text-anchor="middle"
          >${t.label}</text
        >
      `}),a=n.map((t,n)=>{let r=A.map((n,r)=>e.point(r,(t.adjustedCriteria[n.key]??50)/100*V).join(`,`)).join(` `);return s`<polygon
        points="${r}"
        fill="${U[n].fill}"
        stroke="${U[n].stroke}"
        stroke-width="2.5"
      />`});d(this.container,s`
        <svg viewBox="0 0 ${L} ${R}" width="100%" height="100%">
          ${r} ${i} ${a}

          <!-- Legenda -->
          <g transform="translate(15, 380)" font-family="var(--font-sans)" font-size="10">
            <circle cx="5" cy="0" r="4" fill="var(--color-emerald)" />
            <text x="14" y="3" class="radar-legend-text">${n[0]?n[0].nome:U[0].fallback}</text>

            <circle cx="210" cy="0" r="4" fill="var(--color-primary)" />
            <text x="220" y="3" class="radar-legend-text">
              ${n[1]?n[1].nome:U[1].fallback}
            </text>
          </g>
        </svg>
      `)}},G=class e{constructor({stylesheetUrl:e,openWindow:t}={}){this.stylesheetUrl=e??new URL(`/screening-report.css`,window.location.href).href,this.openWindow=t??((e,t)=>window.open(e,t))}static build({field:e,results:t,stylesheetUrl:n}){let r=t[0];return s`<!DOCTYPE html>
      <html lang="pt-BR">
        <head>
          <meta charset="UTF-8" />
          <title>Relatório Preliminar de Screening - PCED</title>
          <link rel="stylesheet" href="${n}" />
        </head>
        <body>
          <div class="header">
            <h1>PORTAL CAMPO ESCOLA DIGITAL E NOVOS USOS DOS RESERVATÓRIOS</h1>
            <p><strong>Relatório Técnico Preliminar de Screening Multicritério</strong> • Versão 2026.1</p>
            <p>
              <strong>Ativo Avaliado:</strong> ${e?e.nome:`Recôncavo`} |
              <strong>Operador:</strong> ${e?e.operador:`N/A`}
            </p>
          </div>

          <h2>1. Resumo Executivo e Recomendação Preliminar</h2>
          <p>
            Com base na ponderação de critérios técnicos, geológicos, regulatórios e econômicos para a Bacia
            do Recôncavo, a alternativa tecnológica prioritária identificada foi
            <strong>${r.nome}</strong> com índice de aderência de <strong>${r.finalScore}%</strong>.
          </p>

          <h2>2. Ranking das Alternativas Tecnológicas Analisadas</h2>
          <table>
            <thead>
              <tr>
                <th>Posição</th>
                <th>Tecnologia de Uso do Subsolo</th>
                <th>Categoria</th>
                <th>Aderência</th>
              </tr>
            </thead>
            <tbody>
              ${t.map((e,t)=>s` <tr>
                    <td>${t+1}º</td>
                    <td><strong>${e.nome}</strong></td>
                    <td>${e.tag}</td>
                    <td><span class="badge">${e.finalScore}%</span></td>
                  </tr>`)}
            </tbody>
          </table>

          <h2>3. Lacunas de Informação & Recomendações de Próxima Fase</h2>
          <ul>
            ${r.dataGaps.map(e=>s`<li>${e}</li>`)}
          </ul>

          <div class="disclaimer">
            <strong>AVISO LEGAL E ISENÇÃO TÉCNICA:</strong> Este relatório é emitido em caráter preliminar e
            acadêmico para fins de triagem (Screening TRL 5). Não substitui simulação de reservatório
            composicional dinâmica ou projetos executivos com Anotação de Responsabilidade Técnica (ART/CREA).
            Cada autor e operador responde por suas respectivas análises.
          </div>
        </body>
      </html>`}open({field:t,results:n}){if(!n.length)return;let r=this.openWindow(``,`_blank`);if(!r)return;let i=r.document;i.open(),i.write(e.build({field:t,results:n,stylesheetUrl:this.stylesheetUrl}).toString()),i.close(),r.focus()}},K=class extends e{constructor(e,{model:t,radar:n,report:r}){super(e),this.model=t,this.radar=n??new W(e?.querySelector(`#screeningRadarSvg`)??null),this.report=r??new G,this.results=[]}onMount(){this.ranking=this.find(`#screeningRankingList`),this.bindWeights(),this.bindFieldSelect(),this.update(),this.listen(this.find(`#btnGenerateScreeningReport`),`click`,()=>this.report.open({field:this.model.field,results:this.results}))}bindWeights(){A.forEach(({key:e})=>{let t=this.find(`#weight_${e}`),n=this.find(`#val_${e}`);this.listen(t,`input`,()=>{let r=parseInt(t.value,10);this.model.setWeight(e,r),n&&(n.textContent=`${r}%`),this.update()})})}bindFieldSelect(){let e=this.find(`#screeningFieldSelect`);e&&(d(e,s`${this.model.fields.map(e=>s`
          <option value="${e.id}" ${e.id===this.model.selectedField&&`selected`}>
            ${e.nome} (${e.formacoes}) - ${e.status}
          </option>
        `)}`),this.listen(e,`change`,()=>{this.model.selectField(e.value),this.update()}))}update(){this.results=this.model.compute(),this.renderRanking(),this.radar.render(this.results)}renderRanking(){this.ranking&&(d(this.ranking,s`${this.results.map((e,t)=>s`
          <div class="card-glass screening-card">
            <div class="screening-card-head">
              <div>
                <span class="badge badge-method screening-rank-badge">${I.rankLabel(t)}</span>
                <h4 class="screening-card-title">${e.nome}</h4>
                <p class="screening-card-meta">${e.tag} • Potencial: ${e.potencialBacia}</p>
              </div>
              <div class="screening-score">
                <div class="screening-score-value score-${I.scoreBand(e.finalScore)}">
                  ${e.finalScore}%
                </div>
                <div class="screening-score-label">Aderência Geral</div>
              </div>
            </div>

            <p class="screening-card-desc">${e.descricao}</p>

            <div class="screening-progress"><div class="screening-progress-fill"></div></div>

            <details class="screening-gaps">
              <summary class="screening-gaps-summary">
                Lacunas de Dados & Próximos Estudos Identificados (${e.dataGaps.length})
              </summary>
              <ul class="screening-gaps-list">
                ${e.dataGaps.map(e=>s`<li>${e}</li>`)}
              </ul>
            </details>
          </div>
        `)}`),[...this.ranking.querySelectorAll(`.screening-card`)].forEach((e,t)=>{let n=this.results[t];e.style.setProperty(`--tech-color`,r(n.cor,`var(--color-primary)`)),e.style.setProperty(`--score`,`${n.finalScore}%`)}))}},q={faults:`layerFaults`,pipelines:`layerPipelines`,environment:`layerEnvironment`,opc:`layerOpc`},J=a(`
  <defs>
    <!-- Gradientes para formações geológicas e água -->
    <linearGradient id="bayWaterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f2b48" stop-opacity="0.9" />
      <stop offset="100%" stop-color="#08182b" stop-opacity="0.95" />
    </linearGradient>

    <linearGradient id="grabenGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#142036" />
      <stop offset="50%" stop-color="#1a2942" />
      <stop offset="100%" stop-color="#121b2c" />
    </linearGradient>

    <linearGradient id="basementGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0d1422" />
      <stop offset="100%" stop-color="#080c14" />
    </linearGradient>

    <!-- Filtros de brilho para os marcadores -->
    <filter id="glowGold" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="3" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>

    <filter id="glowCyan" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="4" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>

  <!-- Fundo geral do embasamento cristalino circundante -->
  <rect width="800" height="700" fill="url(#basementGrad)" />

  <!-- Grade geográfica sutil (coordenadas UTM / graus) -->
  <g stroke="rgba(255,255,255,0.03)" stroke-width="1" stroke-dasharray="4 6">
    <line x1="100" y1="0" x2="100" y2="700" />
    <line x1="250" y1="0" x2="250" y2="700" />
    <line x1="400" y1="0" x2="400" y2="700" />
    <line x1="550" y1="0" x2="550" y2="700" />
    <line x1="700" y1="0" x2="700" y2="700" />

    <line x1="0" y1="120" x2="800" y2="120" />
    <line x1="0" y1="240" x2="800" y2="240" />
    <line x1="0" y1="360" x2="800" y2="360" />
    <line x1="0" y1="480" x2="800" y2="480" />
    <line x1="0" y1="600" x2="800" y2="600" />
  </g>

  <!-- Polígono estrutural do graben da Bacia do Recôncavo -->
  <path id="basinPolygon" d="
    M 380,60
    C 430,70 510,120 540,190
    C 570,250 560,340 540,410
    C 520,470 480,540 440,610
    C 390,660 330,670 290,640
    C 250,600 240,520 250,450
    C 260,370 270,300 290,220
    C 310,140 340,70 380,60 Z"
    fill="url(#grabenGrad)"
    stroke="rgba(245, 158, 11, 0.35)"
    stroke-width="2"
    stroke-dasharray="8 4"
  />

  <!-- Compartimentos geológicos (anotações estruturais) -->
  <g id="geologicalLabels" opacity="0.45" font-family="var(--font-mono)" font-size="11" fill="#94a3b8" letter-spacing="1">
    <text x="370" y="140">COMPARTIMENTO NORTE</text>
    <text x="440" y="320">COMPARTIMENTO CENTRAL</text>
    <text x="280" y="560">COMPARTIMENTO SUL</text>
    <text x="50" y="660" font-size="10">DATUM: SIRGAS 2000 | BACIA DO RECÔNCAVO (ONSHORE)</text>
  </g>

  <!-- Falhas geológicas principais (camada "faults") -->
  <g id="layerFaults" class="gis-layer">
    <!-- Falha de Salvador (borda leste mestra) -->
    <path d="M 540,160 Q 570,300 520,460 T 420,620"
          fill="none" stroke="#ef4444" stroke-width="2.5" stroke-dasharray="6 3" opacity="0.75" />
    <text x="545" y="380" fill="#ef4444" font-size="10" font-family="var(--font-mono)" transform="rotate(78 545 380)">FALHA DE SALVADOR (BORDA LESTE)</text>

    <!-- Falha de Mata-Catu -->
    <path d="M 330,190 Q 420,310 470,440"
          fill="none" stroke="#f97316" stroke-width="1.8" stroke-dasharray="4 2" opacity="0.65" />
    <text x="360" y="270" fill="#f97316" font-size="9" font-family="var(--font-mono)">FALHA DE MATA-CATU</text>

    <!-- Falha de Maragogipe (borda oeste) -->
    <path d="M 270,180 Q 240,340 230,520"
          fill="none" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 3" opacity="0.6" />
    <text x="180" y="360" fill="#ef4444" font-size="9" font-family="var(--font-mono)" transform="rotate(86 180 360)">FALHA DE MARAGOGIPE (BORDA OESTE)</text>
  </g>

  <!-- Área marinha: Baía de Todos os Santos e Ilha de Itaparica -->
  <g id="layerGeography">
    <path d="
      M 210,540
      C 260,530 320,550 360,590
      C 390,620 410,650 430,700
      L 150,700
      L 150,580 Z"
      fill="url(#bayWaterGrad)"
      stroke="rgba(6, 182, 212, 0.4)"
      stroke-width="1.5"
    />
    <text x="240" y="630" fill="rgba(34, 211, 238, 0.6)" font-size="12" font-weight="600" font-family="var(--font-display)">BAÍA DE TODOS OS SANTOS</text>

    <!-- Ilha de Itaparica -->
    <path d="M 270,610 C 290,600 300,630 280,660 C 265,650 260,630 270,610 Z"
          fill="#18273d" stroke="rgba(34, 211, 238, 0.5)" stroke-width="1" />
    <text x="268" y="635" fill="#94a3b8" font-size="8" font-family="var(--font-sans)">Ilha de Itaparica</text>

    <!-- Costa de Salvador -->
    <path d="M 370,620 Q 400,630 420,680 L 450,700 L 410,700 Z" fill="#18273d" />
    <circle cx="395" cy="640" r="4" fill="#fbbf24" />
    <text x="405" y="644" fill="#ffffff" font-weight="700" font-size="11" font-family="var(--font-sans)">Salvador</text>
  </g>

  <!-- Malha de dutos: oleodutos e gasodutos (camada "pipelines") -->
  <g id="layerPipelines" class="gis-layer">
    <!-- Gasoduto tronco Pojuca-Camaçari-Salvador -->
    <path d="M 420,340 L 430,410 L 390,480 L 410,580 L 395,640"
          fill="none" stroke="#06b6d4" stroke-width="3" stroke-linecap="round" opacity="0.8" />

    <!-- Oleoduto Água Grande / Taquipe / Candeias / RLAM (Mataripe) -->
    <path d="M 440,370 L 390,450 L 360,480 L 330,530"
          fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="6 3" opacity="0.8" />

    <text x="445" y="440" fill="#06b6d4" font-size="9" font-family="var(--font-mono)">GASODUTO TRONCO</text>
    <text x="315" y="490" fill="#f59e0b" font-size="9" font-family="var(--font-mono)">OLEODUTO MATARIPE</text>
  </g>

  <!-- Áreas ambientais / manguezais sensíveis (camada "environment") -->
  <g id="layerEnvironment" class="gis-layer">
    <path d="M 310,530 Q 340,545 360,535 T 390,570"
          fill="none" stroke="#10b981" stroke-width="5" opacity="0.3" stroke-linecap="round" />
    <text x="240" y="525" fill="#34d399" font-size="8" font-family="var(--font-sans)">Área de Preservação / Manguezal (APA BTS)</text>
  </g>

  <!-- Blocos de Oferta Permanente da ANP (camada "opc") -->
  <g id="layerOpc" class="gis-layer">
    <rect x="420" y="160" width="80" height="60"
          fill="rgba(139, 92, 246, 0.15)" stroke="rgba(139, 92, 246, 0.6)" stroke-width="1.5" stroke-dasharray="4 2" />
    <text x="425" y="180" fill="#c4b5fd" font-size="9" font-family="var(--font-mono)">BLOCO REC-T-128</text>
    <text x="425" y="195" fill="#a78bfa" font-size="7" font-family="var(--font-sans)">Oferta Permanente ANP</text>
  </g>
`),Y=class e{constructor(){if(new.target===e)throw TypeError(`MapView é abstrata: use uma implementação como SvgBasinMap.`);this.selectHandler=()=>{}}render(e){throw Error(`MapView.render() não implementado.`)}updateVisibility(e){throw Error(`MapView.updateVisibility() não implementado.`)}setLayerVisible(e,t){throw Error(`MapView.setLayerVisible() não implementado.`)}highlight(e){throw Error(`MapView.highlight() não implementado.`)}onSelect(e){this.selectHandler=e}destroy(){}},X={oleo:`#f59e0b`,gas:`#3b82f6`,transicao:`#10b981`,opc:`#8b5cf6`},ae=class extends Y{constructor(e){super(),this.svg=e,this.fields=new Map,this.onClick=this.onClick.bind(this),this.svg?.addEventListener(`click`,this.onClick)}render(e){this.fields=new Map(e.map(e=>[String(e.id),e])),this.svg&&d(this.svg,s`
        ${J}
        <!-- Marcadores dos campos de petróleo e gás -->
        <g id="fieldPinsGroup">${e.map(e=>this.pinTemplate(e))}</g>
      `)}pinTemplate(e){let t=e.id===`quiambina`||e.id===`mamoeiro`,n=X[e.tipo]||X.oleo,r=t?e.nome:`${e.nome} (em estruturação)`,i=r.length*6.8+14;return s`
      <g
        class="map-pin-item${t?``:` is-standby`}"
        id="pin-${e.id}"
        data-field-id="${e.id}"
        transform="translate(${Number(e.mapX)||0}, ${Number(e.mapY)||0})"
        style="${t?`cursor: pointer;`:`cursor: default; opacity: 0.65;`}"
      >
        ${t?s`<circle cx="0" cy="0" r="14" fill="${n}" opacity="0.25" class="pin-pulse" />`:``}
        <circle
          cx="0"
          cy="0"
          r="${t?8:6}"
          fill="${n}"
          stroke="#ffffff"
          stroke-width="${t?2:1.5}"
          ${t?`filter="url(#glowGold)"`:``}
        />
        <rect
          x="12"
          y="-12"
          width="${i}"
          height="22"
          rx="4"
          fill="${t?`rgba(10, 14, 23, 0.9)`:`rgba(10, 14, 23, 0.75)`}"
          stroke="${t?`rgba(245, 158, 11, 0.4)`:`rgba(255,255,255,0.12)`}"
          stroke-width="1"
        />
        <text x="18" y="3" fill="${t?`#ffffff`:`#cbd5e1`}" font-family="var(--font-display)" font-size="10" font-weight="${t?`700`:`500`}">
          ${r}
        </text>
      </g>
    `}updateVisibility(e){this.pins().forEach(t=>{let n=this.fields.get(t.dataset.fieldId);t.classList.toggle(`is-dimmed`,!n||!e(n))})}setLayerVisible(e,t){let n=q[e]||q.opc,r=this.svg?.querySelector(`#${n}`);r&&r.classList.toggle(`hidden`,!t)}highlight(e){this.pins().forEach(t=>t.classList.toggle(`active-pin`,t.dataset.fieldId===e))}pins(){return this.svg?[...this.svg.querySelectorAll(`.map-pin-item`)]:[]}onClick(e){let t=e.target.closest(`.map-pin-item`);t&&(t.dataset.fieldId===`quiambina`||t.dataset.fieldId===`mamoeiro`)&&this.selectHandler(t.dataset.fieldId)}destroy(){this.svg?.removeEventListener(`click`,this.onClick)}},oe=class e{constructor(){this.buffer=``}feed(t){this.buffer+=t.replace(/\r\n?/g,`
`);let n=[],r;for(;(r=this.buffer.indexOf(`

`))!==-1;){let t=this.buffer.slice(0,r);this.buffer=this.buffer.slice(r+2);let i=e.parseBlock(t);i!==void 0&&n.push(i)}return n}flush(){let t=this.buffer;this.buffer=``;let n=e.parseBlock(t);return n===void 0?[]:[n]}static parseBlock(e){let t=e.split(`
`).filter(e=>e.startsWith(`data:`)).map(e=>e.slice(5).trim()).join(``);return t?JSON.parse(t):void 0}static async read(t,n){let r=new e,i=t.getReader(),a=new TextDecoder;for(;;){let{value:e,done:t}=await i.read();if(t)break;r.feed(a.decode(e,{stream:!0})).forEach(n)}r.feed(a.decode()).forEach(n),r.flush().forEach(n)}},se=class{constructor(e=c){this.client=e}fetchConfig(){return this.client.get(`/assistente/config/`)}async ask({pergunta:e,historico:t,captcha:n},r,i){let a=await this.client.postStream(`/assistente/`,{pergunta:e,historico:t,captcha:n},{signal:i,errorMessage:`Erro ao falar com o assistente.`});await oe.read(a.body,r)}},{router:Z}=o(u);new p().mount();var Q=new g,ce=new E(document.getElementById(`legalModalOverlay`),Z).mount();new m(document.getElementById(`authModalOverlay`),Z,Q).mount();var le=new T(document.getElementById(`aiChatDrawer`),{service:new se,toggleButton:document.getElementById(`aiAssistantToggle`)}).mount(),$=new v(document.getElementById(`fieldDrawerOverlay`),{router:Z,onAskAssistant:e=>le.ask(`Explique os aspectos técnicos, histórico de produção e método de elevação do ${e.nome}.`)}).mount();Z.on(`roadmap-info`,()=>alert(`Novos módulos de elevação serão adicionados nos próximos ciclos do PCED.`));try{let e=await new ee().load();ce.setInstrument(e.legalInstrument),new D(document.getElementById(`thematicModulesAccordion`)).mount().render(e),new O(document.getElementById(`regulatoryTimelineContainer`)).mount().render(e),new k(document.getElementById(`demandsListContainer`),Q).mount().render(e),new ne(document.getElementById(`mapa-bacia`),{fields:e.fields,map:new ae(document.getElementById(`reconcavoMapSvg`)),drawer:$}).mount(),new K(document.getElementById(`screening`),{model:new I({technologies:e.screeningTechnologies,fields:e.fields})}).mount()}catch(e){f(e)}