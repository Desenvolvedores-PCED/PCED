/**
 * PORTAL CAMPO ESCOLA DIGITAL (PCED) - 3D SIMULATOR & WEBGWL DIGITAL TWIN
 * Simulação Cinemática do Bombeio Mecânico (BM) e Estação de Gás com Carta Dinamométrica
 */

export class PCEDDigitalTwinSimulation {
  constructor() {
    this.canvas = document.getElementById("pcedSimCanvas");
    this.dynCanvas = document.getElementById("dynamometerCanvas");
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext("2d");
    this.dynCtx = this.dynCanvas ? this.dynCanvas.getContext("2d") : null;

    // Estado da Simulação
    this.activeAsset = "quiambina"; // "quiambina" ou "mamoeiro"
    this.spm = 8.5; // Golpes por minuto
    this.strokeLength = 86; // Polegadas de curso da haste
    this.crankAngle = 0; // Radianos
    this.scenario = "normal"; // normal, gas_pound, parted_rod, fluid_pound
    this.cameraAngle = "perspective"; // perspective, side, wellhead, subsurface

    // Telemetria em Tempo Real
    this.telemetry = {
      pprl: 16420, // Peak Polished Rod Load (lbs)
      mprl: 4850,  // Min Polished Rod Load (lbs)
      vazaoEstimada: 42.5, // bbl/dia por poço
      potenciaMotorKw: 24.2,
      pressaoCabecaPsi: 145,
      eficienciaVol: 88.5 // %
    };

    // Histórico de pontos para a Carta Dinamométrica
    this.dynPoints = [];
    this.maxDynPoints = 80;

    this.isRunning = true;
    this.lastTime = performance.now();

    this.init();
  }

  init() {
    this.resizeCanvas();
    window.addEventListener("resize", () => this.resizeCanvas());

    this.setupControlListeners();
    this.animate();
  }

  resizeCanvas() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * window.devicePixelRatio || 800;
    this.canvas.height = rect.height * window.devicePixelRatio || 500;

    if (this.dynCanvas) {
      const dynRect = this.dynCanvas.getBoundingClientRect();
      this.dynCanvas.width = dynRect.width * window.devicePixelRatio || 300;
      this.dynCanvas.height = dynRect.height * window.devicePixelRatio || 140;
    }
  }

  setupControlListeners() {
    // Slider SPM
    const spmSlider = document.getElementById("simSpmSlider");
    const spmVal = document.getElementById("simSpmValue");
    if (spmSlider) {
      spmSlider.addEventListener("input", (e) => {
        this.spm = parseFloat(e.target.value);
        if (spmVal) spmVal.textContent = `${this.spm.toFixed(1)} SPM`;
        this.updateTelemetryValues();
      });
    }

    // Slider Curso
    const strokeSlider = document.getElementById("simStrokeSlider");
    const strokeVal = document.getElementById("simStrokeValue");
    if (strokeSlider) {
      strokeSlider.addEventListener("input", (e) => {
        this.strokeLength = parseInt(e.target.value);
        if (strokeVal) strokeVal.textContent = `${this.strokeLength}"`;
        this.updateTelemetryValues();
      });
    }

    // Botões de Cenário de Falha
    document.querySelectorAll(".scenario-btn[data-scenario]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".scenario-btn[data-scenario]").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        this.scenario = btn.getAttribute("data-scenario");
        this.dynPoints = [];
        this.updateTelemetryValues();
      });
    });

    // Alternar Câmera / Visões
    document.querySelectorAll(".sim-tool-btn[data-view]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".sim-tool-btn[data-view]").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        this.cameraAngle = btn.getAttribute("data-view");
      });
    });

    // Alternar Ativo (Quiambina vs Fazenda Mamoeiro)
    const assetSelect = document.getElementById("simAssetSelect");
    if (assetSelect) {
      assetSelect.addEventListener("change", (e) => {
        this.loadFieldAsset(e.target.value);
      });
    }
  }

  loadFieldAsset(assetId) {
    this.activeAsset = assetId;
    const titleEl = document.getElementById("simAssetTitle");
    const descEl = document.getElementById("simAssetDescription");
    const dynContainer = document.getElementById("dynamometerContainer");

    if (assetId === "mamoeiro") {
      if (titleEl) titleEl.textContent = "Fazenda Mamoeiro — Estação de Gás Natural";
      if (descEl) descEl.textContent = "Estação coletora de gás: manifold de alta pressão, separador bifásico e compressor alternativo.";
      if (dynContainer) dynContainer.style.display = "none";
    } else {
      if (titleEl) titleEl.textContent = "Quiambina — Bombeio Mecânico C-456D";
      if (descEl) descEl.textContent = "Unidade de bombeio convencional com balancim oscilante, contrapesos e haste polida.";
      if (dynContainer) dynContainer.style.display = "block";
    }

    const selectEl = document.getElementById("simAssetSelect");
    if (selectEl) selectEl.value = assetId;

    this.updateTelemetryValues();
  }

  updateTelemetryValues() {
    // Fórmulas de Engenharia Petrolífera para cálculo de cargas e vazão
    const spmFactor = this.spm / 8.5;
    const strokeFactor = this.strokeLength / 86;

    if (this.activeAsset === "mamoeiro") {
      this.telemetry.pressaoCabecaPsi = Math.round(1150 * strokeFactor);
      this.telemetry.vazaoEstimada = Math.round(185 * spmFactor); // mil m³/dia
      this.telemetry.potenciaMotorKw = Math.round(180 * spmFactor);
      this.telemetry.eficienciaVol = 94.2;
    } else {
      // Bombeio Mecânico em Quiambina
      let basePPRL = 16400 * strokeFactor * (1 + 0.15 * spmFactor);
      let baseMPRL = 4800 * strokeFactor * (1 - 0.12 * spmFactor);

      if (this.scenario === "gas_pound") {
        basePPRL *= 0.88;
        baseMPRL *= 0.75;
        this.telemetry.eficienciaVol = 54.0;
      } else if (this.scenario === "parted_rod") {
        basePPRL = 2200;
        baseMPRL = 2100;
        this.telemetry.eficienciaVol = 0.0;
      } else {
        this.telemetry.eficienciaVol = (88.5 * (1 - (this.spm - 8) * 0.03)).toFixed(1);
      }

      this.telemetry.pprl = Math.round(basePPRL);
      this.telemetry.mprl = Math.round(baseMPRL);
      this.telemetry.vazaoEstimada = Math.round(42 * spmFactor * (this.telemetry.eficienciaVol / 100));
      this.telemetry.potenciaMotorKw = Math.round(24 * spmFactor);
    }

    // Atualiza HUD de telemetria
    const tPprl = document.getElementById("hudPprl");
    const tVazao = document.getElementById("hudVazao");
    const tKw = document.getElementById("hudPower");
    const tEff = document.getElementById("hudEfficiency");

    if (tPprl) tPprl.textContent = this.activeAsset === "mamoeiro" ? `${this.telemetry.pressaoCabecaPsi} PSI` : `${this.telemetry.pprl} lbs`;
    if (tVazao) tVazao.textContent = this.activeAsset === "mamoeiro" ? `${this.telemetry.vazaoEstimada} km³/d` : `${this.telemetry.vazaoEstimada} bbl/d`;
    if (tKw) tKw.textContent = `${this.telemetry.potenciaMotorKw} kW`;
    if (tEff) tEff.textContent = `${this.telemetry.eficienciaVol}%`;
  }

  animate() {
    if (!this.isRunning) return;

    const now = performance.now();
    const dt = (now - this.lastTime) / 1000;
    this.lastTime = now;

    // Velocidade angular = SPM * 2PI / 60
    const omega = (this.spm * 2 * Math.PI) / 60;
    this.crankAngle += omega * dt;

    // Renderiza a cena do ativo ativo
    if (this.activeAsset === "mamoeiro") {
      this.renderGasFacilityScene();
    } else {
      this.renderPumpJackScene();
      this.recordAndRenderDynamometer();
    }

    requestAnimationFrame(() => this.animate());
  }

  renderPumpJackScene() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);

    // Céu e Iluminação de Fundo Tecnológica (Bacia do Recôncavo Sunset)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, "#080c16");
    skyGrad.addColorStop(0.7, "#111a2d");
    skyGrad.addColorStop(1, "#18263d");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Solo do Pad de Produção de Quiambina (Cascalho e Solo Argiloso)
    const groundY = h * 0.78;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, groundY, w, h - groundY);

    // Linha do solo com detalhe
    ctx.strokeStyle = "rgba(245, 158, 11, 0.4)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(w, groundY);
    ctx.stroke();

    // Grade de perspectiva de engenharia
    ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(x + 30, h);
      ctx.stroke();
    }

    // Geometria Cinemática da Unidade de Bombeio Mecânico
    // Centro do Samson Post (Torre)
    const samsonX = w * 0.45;
    const samsonTopY = groundY - h * 0.38;

    // Torre Samson Post (Estrutura em A)
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(samsonX - 50, groundY);
    ctx.lineTo(samsonX, samsonTopY);
    ctx.lineTo(samsonX + 50, groundY);
    ctx.stroke();

    // Travessas horizontais da torre
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(samsonX - 25, groundY - (groundY - samsonTopY) * 0.5);
    ctx.lineTo(samsonX + 25, groundY - (groundY - samsonTopY) * 0.5);
    ctx.stroke();

    // Rolamento Central / Mancal Principal (Saddle Bearing)
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(samsonX, samsonTopY, 10, 0, Math.PI * 2);
    ctx.fill();

    // Eixo da Manivela e Redutor de Engrenagens
    const crankX = samsonX + 130;
    const crankY = groundY - 50;

    // Base do redutor
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2;
    ctx.fillRect(crankX - 35, crankY - 20, 70, 70);
    ctx.strokeRect(crankX - 35, crankY - 20, 70, 70);

    // Contrapeso e Manivela Giratória
    const crankRadius = 45 * (this.strokeLength / 86);
    const pinX = crankX + Math.cos(this.crankAngle) * crankRadius;
    const pinY = crankY + Math.sin(this.crankAngle) * crankRadius;

    // Desenha o braço da manivela
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(crankX, crankY);
    ctx.lineTo(pinX, pinY);
    ctx.stroke();

    // Contrapeso pesado de ferro fundido (Giratório)
    ctx.fillStyle = "#b45309";
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.save();
    ctx.translate(crankX, crankY);
    ctx.rotate(this.crankAngle);
    ctx.fillRect(-20, -15, 60, 30);
    ctx.strokeRect(-20, -15, 60, 30);
    ctx.restore();

    // Ponto Traseiro do Balancim (Equalizer)
    const beamRearLength = 130;
    const beamFrontLength = 170;

    // Ângulo de oscilação do balancim $\alpha$ em função da manivela
    const maxBeamAngle = 0.22 * (this.strokeLength / 86);
    const beamAngle = Math.sin(this.crankAngle) * maxBeamAngle;

    const rearX = samsonX + Math.cos(beamAngle) * beamRearLength;
    const rearY = samsonTopY + Math.sin(beamAngle) * beamRearLength;

    const frontX = samsonX - Math.cos(beamAngle) * beamFrontLength;
    const frontY = samsonTopY - Math.sin(beamAngle) * beamFrontLength;

    // Biela (Pitman Arm) conectando o pino da manivela ao balancim traseiro
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(pinX, pinY);
    ctx.lineTo(rearX, rearY);
    ctx.stroke();

    // Viga Mestra do Balancim (Walking Beam)
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(rearX, rearY);
    ctx.lineTo(frontX, frontY);
    ctx.stroke();

    // Detalhe visual da viga I de aço
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(rearX, rearY);
    ctx.lineTo(frontX, frontY);
    ctx.stroke();

    // Cabeça do Cavalo (Horsehead) na ponta frontal do balancim
    ctx.save();
    ctx.translate(frontX, frontY);
    ctx.rotate(beamAngle);

    ctx.fillStyle = "#d97706";
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 48, Math.PI * 0.85, Math.PI * 1.5, false);
    ctx.lineTo(-44, 25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Cabo da Cabeça do Cavalo e Haste Polida (Polished Rod)
    const wellheadX = frontX - 35;
    const horseheadEdgeY = frontY + 30;

    // Cabeça do Poço (Árvore de Natal e Prensa-Cabo / Stuffing Box)
    const stuffingBoxY = groundY - 60;
    
    // Árvore de natal e cabeça do revestimento
    ctx.fillStyle = "#334155";
    ctx.fillRect(wellheadX - 18, stuffingBoxY, 36, 60);
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2;
    ctx.strokeRect(wellheadX - 18, stuffingBoxY, 36, 60);

    // Válvulas laterais (Gauges e Manifolds de surgência)
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(wellheadX + 18, stuffingBoxY + 15, 25, 8);
    ctx.fillRect(wellheadX - 43, stuffingBoxY + 15, 25, 8);

    // Manômetro com luz indicadora
    ctx.beginPath();
    ctx.arc(wellheadX + 46, stuffingBoxY + 19, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#000";
    ctx.stroke();

    // Haste Polida (Sobe e desce com a cabeça do cavalo)
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(wellheadX, horseheadEdgeY);
    ctx.lineTo(wellheadX, stuffingBoxY + 30);
    ctx.stroke();

    // Cabo de aço trançado (Bridle)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(wellheadX - 6, horseheadEdgeY - 10);
    ctx.lineTo(wellheadX - 6, horseheadEdgeY + 15);
    ctx.moveTo(wellheadX + 6, horseheadEdgeY - 10);
    ctx.lineTo(wellheadX + 6, horseheadEdgeY + 15);
    ctx.stroke();

    // Carreta de Óleo no Fundo (Cenário de Quiambina)
    this.renderTankTruck(w * 0.78, groundY - 45);

    // Efeito visual de subsuperfície se a câmera for 'subsurface'
    if (this.cameraAngle === "subsurface") {
      this.renderSubsurfaceReservoir(wellheadX, groundY, w, h);
    }
  }

  renderTankTruck(truckX, truckY) {
    const ctx = this.ctx;
    // Cavalo mecânico da carreta
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(truckX + 70, truckY - 20, 45, 45);
    // Janela
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(truckX + 90, truckY - 15, 20, 18);
    // Tanque de óleo (Carreta isotérmica)
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.roundRect(truckX - 40, truckY - 25, 105, 40, 15);
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.stroke();

    // Rótulo da carreta
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 9px sans-serif";
    ctx.fillText("PETRÓLEO CRU", truckX - 25, truckY);

    // Rodas
    ctx.fillStyle = "#0f172a";
    [truckX - 25, truckX - 5, truckX + 50, truckX + 80, truckX + 100].forEach(rx => {
      ctx.beginPath();
      ctx.arc(rx, truckY + 22, 9, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  renderSubsurfaceReservoir(wellX, groundY, w, h) {
    const ctx = this.ctx;
    // Janela translúcida de subsuperfície
    ctx.fillStyle = "rgba(10, 14, 23, 0.88)";
    ctx.fillRect(wellX - 100, groundY + 10, 200, h - groundY - 20);
    ctx.strokeStyle = "var(--color-primary)";
    ctx.lineWidth = 1;
    ctx.strokeRect(wellX - 100, groundY + 10, 200, h - groundY - 20);

    // Tubing e Casing descendo
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wellX, groundY);
    ctx.lineTo(wellX, h - 30);
    ctx.stroke();

    // Coluna de hastes interna
    const strokePos = Math.sin(this.crankAngle) * 15;
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wellX, groundY);
    ctx.lineTo(wellX, h - 45 + strokePos);
    ctx.stroke();

    // Bomba de Fundo (Pistão e Válvulas)
    ctx.fillStyle = "#10b981";
    ctx.fillRect(wellX - 8, h - 50 + strokePos, 16, 25);

    // Arenito Sergi
    ctx.fillStyle = "rgba(245, 158, 11, 0.25)";
    ctx.fillRect(wellX - 90, h - 70, 180, 50);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "10px monospace";
    ctx.fillText("Fm. Sergi (1420m)", wellX - 70, h - 55);
  }

  renderGasFacilityScene() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);

    // Céu azul solar do Recôncavo
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#0b1528");
    sky.addColorStop(1, "#1e293b");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const groundY = h * 0.75;
    ctx.fillStyle = "#334155";
    ctx.fillRect(0, groundY, w, h - groundY);

    // Manifold de Gás de Alta Pressão
    const manifoldX = w * 0.25;
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(manifoldX, groundY - 40, 180, 12);
    // Válvulas verticais
    for (let i = 0; i < 4; i++) {
      const vx = manifoldX + 25 + i * 40;
      ctx.fillStyle = "#0284c7";
      ctx.fillRect(vx, groundY - 70, 10, 30);
      // Volante da válvula
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(vx + 5, groundY - 72, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vasos Separadores Verticais Bifásicos
    const sepX = w * 0.55;
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.roundRect(sepX, groundY - 190, 50, 180, 15);
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(sepX + 70, groundY - 190, 50, 180, 15);
    ctx.fill();
    ctx.stroke();

    // Tubulações amarelas e verdes de gás e condensado
    ctx.strokeStyle = "#eab308";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(manifoldX + 180, groundY - 34);
    ctx.lineTo(sepX, groundY - 100);
    ctx.stroke();

    // Skid de Compressores Reciprocantes de Gás
    const compX = w * 0.78;
    ctx.fillStyle = "#d97706";
    ctx.fillRect(compX, groundY - 75, 120, 70);
    ctx.strokeStyle = "#f59e0b";
    ctx.strokeRect(compX, groundY - 75, 120, 70);

    // Pulsação animada dos pistões do compressor
    const pulse = (Math.sin(this.crankAngle * 2) + 1) * 3;
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(compX + 30, groundY - 60 - pulse, 60, 25);

    // Flare Stack ao Fundo (Com chama limpa)
    const flareX = w * 0.12;
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(flareX, groundY);
    ctx.lineTo(flareX, groundY - 240);
    ctx.stroke();

    // Chama do Flare (Vigília)
    ctx.fillStyle = "rgba(245, 158, 11, 0.85)";
    ctx.beginPath();
    ctx.arc(flareX, groundY - 245, 8 + Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  recordAndRenderDynamometer() {
    if (!this.dynCtx) return;

    // Calcula Deslocamento (Stroke) de 0 a 100%
    const strokePosPct = (Math.sin(this.crankAngle - Math.PI / 2) + 1) / 2; // 0 = Ponto Morto Inferior, 1 = Ponto Morto Superior
    const isUpstroke = Math.cos(this.crankAngle - Math.PI / 2) > 0;

    let loadPounds = 0;

    // Modelo Teórico da Carta Dinamométrica de Superfície
    if (this.scenario === "normal") {
      // Formato elíptico característico de ciclo de carga no curso ascendente e alívio no curso descendente
      if (isUpstroke) {
        loadPounds = this.telemetry.mprl + (this.telemetry.pprl - this.telemetry.mprl) * Math.sin(strokePosPct * Math.PI * 0.85 + 0.15);
      } else {
        loadPounds = this.telemetry.mprl + (this.telemetry.pprl - this.telemetry.mprl) * 0.18 * Math.sin(strokePosPct * Math.PI);
      }
    } else if (this.scenario === "gas_pound") {
      // Efeito de gás: retardo na tomada de carga no curso ascendente devido à compressão de gás livre
      if (isUpstroke) {
        if (strokePosPct < 0.45) {
          loadPounds = this.telemetry.mprl + 600;
        } else {
          loadPounds = this.telemetry.mprl + (this.telemetry.pprl - this.telemetry.mprl) * Math.sin((strokePosPct - 0.4) * Math.PI);
        }
      } else {
        loadPounds = this.telemetry.mprl + 400;
      }
    } else if (this.scenario === "parted_rod") {
      // Haste partida: apenas o peso morto do trecho superior da haste sem resistência de fluido
      loadPounds = 2150 + Math.sin(strokePosPct * Math.PI) * 150;
    }

    // Salva ponto na fila da carta
    this.dynPoints.push({ x: strokePosPct, y: loadPounds });
    if (this.dynPoints.length > this.maxDynPoints) {
      this.dynPoints.shift();
    }

    // Renderiza a Carta Dinamométrica no Canvas Menor
    const dctx = this.dynCtx;
    const dw = this.dynCanvas.width;
    const dh = this.dynCanvas.height;

    dctx.clearRect(0, 0, dw, dh);

    // Eixos e Linhas de Grade
    dctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    dctx.lineWidth = 1;
    dctx.strokeRect(25, 10, dw - 40, dh - 30);

    // Linha intermediária
    dctx.beginPath();
    dctx.moveTo(25, dh / 2);
    dctx.lineTo(dw - 15, dh / 2);
    dctx.stroke();

    // Rótulos de Eixo
    dctx.fillStyle = "#64748b";
    dctx.font = "8px monospace";
    dctx.fillText("CARGA", 2, 14);
    dctx.fillText("CURSO", dw - 35, dh - 6);

    // Traça o loop da Carta Dinamométrica
    if (this.dynPoints.length > 2) {
      dctx.strokeStyle = this.scenario === "normal" ? "#f59e0b" : "#ef4444";
      dctx.lineWidth = 2.5;
      dctx.beginPath();

      const minLoad = 1000;
      const maxLoad = 20000;

      this.dynPoints.forEach((pt, idx) => {
        const px = 25 + pt.x * (dw - 45);
        const normY = (pt.y - minLoad) / (maxLoad - minLoad);
        const py = (dh - 25) - normY * (dh - 40);

        if (idx === 0) dctx.moveTo(px, py);
        else dctx.lineTo(px, py);
      });

      dctx.stroke();

      // Ponto atual em tempo real pulsante
      const lastPt = this.dynPoints[this.dynPoints.length - 1];
      const curX = 25 + lastPt.x * (dw - 45);
      const curNormY = (lastPt.y - minLoad) / (maxLoad - minLoad);
      const curY = (dh - 25) - curNormY * (dh - 40);

      dctx.fillStyle = "#22d3ee";
      dctx.beginPath();
      dctx.arc(curX, curY, 4, 0, Math.PI * 2);
      dctx.fill();
    }
  }
}
