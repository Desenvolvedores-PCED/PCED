/**
 * PORTAL CAMPO ESCOLA DIGITAL (PCED) - DATA ENGINE
 * Base de Dados Estruturada da Bacia do Recôncavo, Campos, ANP BI, Módulos e Produção Acadêmica
 */

const PCED_DATA = {
  // Metadados Gerais
  info: {
    title: "Portal Campo Escola Digital e Novos Usos dos Reservatórios Geológicos",
    bacia: "Bacia do Recôncavo",
    local: "Salvador, Bahia • 2026",
    natureza: "Iniciativa aberta de P&D, capacitação e inovação tecnológica"
  },

  // Equipe do Grupo de Pesquisa (Página 1 / Whiteboard Frame 1)
  researchTeam: [
    {
      id: "coord-1",
      nome: "Prof. Dr. Ricardo Albuquerque",
      cargo: "Coordenador Geral do PCED",
      instituicao: "UFBA / Doutor em Engenharia de Reservatórios",
      bio: "Mais de 25 anos de experiência em campos maduros terrestres da Bacia do Recôncavo, elevação artificial e modelos digitais.",
      area: "Engenharia de Petróleo & Gestão do Ativo"
    },
    {
      id: "geo-2",
      nome: "Dra. Mariana Sampaio",
      cargo: "Líder de Geologia & Novos Usos",
      instituicao: "UFBA / Pós-Doutorado em Armazenamento Geológico de Carbono",
      bio: "Especialista nas formações Sergi, Candeias e Água Grande, atuando no screening de CCUS e estocagem subterrânea de H2.",
      area: "Geociências & Transição Energética"
    },
    {
      id: "reg-3",
      nome: "Me. Gustavo Mendes",
      cargo: "Pesquisador em Regulação & Governança",
      instituicao: "Especialista em Direito da Energia & ANP",
      bio: "Pesquisa os ritos de cessão de direitos, Oferta Permanente (OPC), cumprimento de conteúdo local e Planos de Desenvolvimento (PD).",
      area: "Regulação ANP & ESG"
    },
    {
      id: "ops-4",
      nome: "Eng. Rafael Bahia",
      cargo: "Especialista em Operações e Elevação Artificial",
      instituicao: "SENAI CIMATEC / Engenheiro de Produção",
      bio: "Especialista em Bombeio Mecânico (BM), BCP e compressores para campos terrestres de gás e óleo pesado.",
      area: "Elevação Mecânica & Confiabilidade"
    },
    {
      id: "ia-5",
      nome: "Beatriz Lemos, M.Sc.",
      cargo: "Desenvolvedora de Gêmeos Digitais & IA",
      instituicao: "Pesquisadora em Simulação Computacional & Unity",
      bio: "Responsável pela modelagem do Ambiente Base em WebGL, telemetria em tempo real e algoritmos de diagnóstico de poço.",
      area: "Digital Twins & RV Imersivo"
    },
    {
      id: "bols-6",
      nome: "Lucas Fontes & Equipe Discente",
      cargo: "Pesquisadores Bolsistas",
      instituicao: "Graduação e Pós-Graduação em Engenharia de Petróleo e Geologia UFBA",
      bio: "Curadoria do acervo científico, compilação de dados do BI ANP e suporte aos módulos de capacitação.",
      area: "Acervo Aberto & Telemetria"
    }
  ],

  // Apoiadores e Parceiros Estratégicos
  sponsors: [
    { nome: "UFBA", desc: "Universidade Federal da Bahia - Centro Proponente", tag: "Academia" },
    { nome: "ANP", desc: "Agência Nacional do Petróleo, Gás Natural e Biocombustíveis", tag: "Regulador" },
    { nome: "SENAI CIMATEC", desc: "Centro Integrado de Manufatura e Tecnologia", tag: "P&D e Inovação" },
    { nome: "FAPESB", desc: "Fundação de Amparo à Pesquisa do Estado da Bahia", tag: "Fomento" },
    { nome: "Operadores Independentes", desc: "Rede de Produtores Terrestres da Bahia", tag: "Indústria" },
    { nome: "Rede Novos Usos", desc: "Consórcio Nacional para Usos do Subsolo e Transição", tag: "Cooperação" }
  ],

  // Campos da Bacia do Recôncavo (com georreferenciamento para SVG/GIS, dados ANP, acervo e mídia)
  fields: [
    {
      id: "quiambina",
      nome: "Campo de Quiambina",
      tipo: "oleo",
      metodoElevacao: "BM",
      metodoNome: "Bombeio Mecânico (BM)",
      operador: "Petrosynergy / Operador Independente",
      municipio: "Entre Rios / Alagoinhas (BA)",
      status: "Em Produção Estável",
      formacoes: "Sergi e Candeias",
      // Coordenadas normalizadas para projeção SVG (viewBox 0 0 800 700)
      mapX: 470,
      mapY: 260,
      // Dados ANP BI (Métricas Oficiais)
      anpData: {
        producaoOleoBblDia: 420,
        producaoGasMilM3Dia: 12.5,
        pocosAtivos: 18,
        pocosInjetores: 2,
        bswMedio: 78.4, // % de água
        grauApi: 32.2,
        rgoMedio: 65, // m³/m³
        profundidadeMediaM: 1420,
        volumeAcumuladoMmbo: 14.8,
        historicoProducao12m: [390, 405, 412, 410, 425, 430, 418, 422, 420, 415, 424, 420]
      },
      // Logística e Infraestrutura
      logistica: {
        escoamento: "Transporte rodoviário por carretas isotérmicas até Estação de Tratamento Coletora",
        instalacoes: "Baterias de produção, separadores de teste e estações de carregamento de caminhões tanque",
        equipeLocal: "8 operadores de campo, 4 técnicos de manutenção mecânica e equipe volante de workover",
        pesquisaInstituicoes: ["UFBA - Lab. de Elevação Artificial", "SENAI CIMATEC"]
      },
      // Trabalhos Científicos e Acadêmicos Públicos
      academicPapers: [
        {
          titulo: "Análise de Cartas Dinamométricas para Diagnóstico de Falhas de Bomba de Fundo no Campo de Quiambina",
          tipo: "Dissertação de Mestrado",
          autor: "Lima, E. R. & Albuquerque, R.",
          ano: 2024,
          instituicao: "UFBA - Programa de Pós-Graduação em Engenharia de Energia",
          resumo: "Estudo comparativo de padrões de cartas de fundo em poços com bombeio mecânico em reservatórios areníticos da Formação Sergi, identificando batida de bomba e presença de gás livre.",
          link: "#"
        },
        {
          titulo: "Otimização Logística do Escoamento de Petróleo Cru por Carretas em Campos Terrestres Maduros da Bahia",
          tipo: "Trabalho de Conclusão de Curso (TCC)",
          autor: "Santos, M. V.",
          ano: 2023,
          instituicao: "UFBA - Departamento de Engenharia de Petróleo",
          resumo: "Avaliação do custo de elevação e transporte do Campo de Quiambina para o Polo Industrial de Camaçari, propondo rotas otimizadas com redução de 14% nas emissões de CO2 equivalentes.",
          link: "#"
        },
        {
          titulo: "Caracterização Petrofísica e Diagênese dos Arenitos Sergi no Setor Nordeste da Bacia do Recôncavo",
          tipo: "Artigo em Periódico Internacional",
          autor: "Sampaio, M., et al.",
          ano: 2022,
          instituicao: "Revista Brasileira de Geociências",
          resumo: "Integração de lâminas delgadas, perfis de poço e dados de porosidade-permeabilidade aplicados ao entendimento da heterogeneidade do reservatório.",
          link: "#"
        }
      ],
      // Entrevistas, Áudios e Notícias
      midia: {
        entrevistaExpert: {
          entrevistado: "Eng. Carlos Eduardo - Especialista em Elevação Mecânica",
          cargo: "Consultor Técnico com 22 anos de atuação na Bacia do Recôncavo",
          tema: "Desafios Operacionais da Elevação por Bombeio Mecânico e Comportamento de Hastes em Quiambina",
          duracao: "08:45 min",
          trechoTranscricao: "Em Quiambina, a presença de gás livre no topo da formação Sergi exige um ajuste muito fino do comprimento de curso e golpes por minuto. Se operarmos acima de 10 SPM sem ancoragem adequada da coluna, o efeito de empuxo provoca flambagem nas hastes inferiores...",
          audioUrl: "simulated_audio_quiambina.mp3"
        },
        depoimentoTrabalhador: {
          autor: "Severino Alves - Técnico de Operações de Campo",
          tempoAtuacao: "18 anos na região de Alagoinhas",
          depoimento: "A rotina do operador de campo aqui envolve checar os cabeçotes, o prensa-cabo da haste polida e o alinhamento das carretas no carregamento. O Campo Escola Digital permite que um novato veja exatamente o que acontece antes de pisar na plataforma."
        },
        noticias: [
          { fonte: "Brasil Energia", manchete: "Operador independente investe em novas hastes e inversores de frequência no Polo Alagoinhas", data: "14/08/2025", link: "#" },
          { fonte: "Portal ANP", manchete: "Aprovada revisão do Plano de Desenvolvimento de Quiambina com foco em extensão da vida útil", data: "02/02/2026", link: "#" }
        ]
      },
      // Suporte no Simulador RV
      rvDisponivel: true,
      rvTipo: "Unidade de Bombeio Mecânico (BM) Convencional C-456D e Estação de Carregamento"
    },

    {
      id: "mamoeiro",
      nome: "Campo Fazenda Mamoeiro",
      tipo: "gas",
      metodoElevacao: "GasStation",
      metodoNome: "Produção de Gás Natural (Separação & Compressão)",
      operador: "Origem Energia / Concessionário",
      municipio: "Pojuca / Mata de São João (BA)",
      status: "Em Produção de Gás",
      formacoes: "Candeias e Maracangalha",
      mapX: 420,
      mapY: 340,
      anpData: {
        producaoOleoBblDia: 35, // Condensado
        producaoGasMilM3Dia: 185.0,
        pocosAtivos: 11,
        pocosInjetores: 0,
        bswMedio: 12.0,
        grauApi: 54.0, // Condensado leve
        rgoMedio: 5200,
        profundidadeMediaM: 2100,
        volumeAcumuladoMmbo: 3.2,
        historicoProducao12m: [175, 180, 182, 178, 190, 188, 185, 184, 186, 185, 187, 185]
      },
      logistica: {
        escoamento: "Gasoduto dedicado de 6 polegadas conectado ao City-Gate da distribuidora estadual (Bahiagás)",
        instalacoes: "Manifold coletor, vaso separador bifásico vertical, skids de compressores alternativos e unidade de desidratação por TEG",
        equipeLocal: "12 engenheiros e operadores de processo contínuo 24/7 com controle supervisório SCADA",
        pesquisaInstituicoes: ["SENAI CIMATEC - Laboratório de Gás e Descarbonização", "UFBA"]
      },
      academicPapers: [
        {
          titulo: "Inventário de Emissões Fugitivas e Detecção de Vazamentos de Metano (LDAR) em Skids de Compressão em Fazenda Mamoeiro",
          tipo: "Dissertação de Mestrado",
          autor: "Ferreira, C. B. & Lemos, G.",
          ano: 2024,
          instituicao: "SENAI CIMATEC - Modelagem Computacional e Tecnologia Industrial",
          resumo: "Quantificação de emissões de Escopo 1 utilizando sensores ópticos OGI e quantificadores de vazamento por ultrassom.",
          link: "#"
        },
        {
          titulo: "Modelagem Termodinâmica da Condensação Retrógrada em Reservatórios de Gás e Condensado da Bacia do Recôncavo",
          tipo: "Artigo Técnico",
          autor: "Guedes, J. P.",
          ano: 2023,
          instituicao: "Rio Oil & Gas Technical Papers",
          resumo: "Análise da queda de produtividade devida ao acúmulo de líquido nas imediações do poço e estratégias de descompressão cíclica.",
          link: "#"
        }
      ],
      midia: {
        entrevistaExpert: {
          entrevistado: "Dra. Eliana Bastos - Coordenadora de Projetos de Gás Natural",
          cargo: "Especialista em Transporte e Medição Fiscal de Gás (Portaria Conjunta ANP/Inmetro nº 1)",
          tema: "Conformidade Metrológica de Placas de Orifício e Redução do Flare em Campos Terrestres",
          duracao: "11:20 min",
          trechoTranscricao: "Em Fazenda Mamoeiro conseguimos zerar a queima contínua em flare através da recirculação do gás para os compressores de elevação secundária...",
          audioUrl: "simulated_audio_mamoeiro.mp3"
        },
        depoimentoTrabalhador: {
          autor: "Marcos Ribeiro - Supervisor de Instrumentação",
          tempoAtuacao: "14 anos",
          depoimento: "Trabalhar com gás sob 80 bar de pressão exige disciplina militar nas permissões de trabalho (PT). O modelo digital do campo permite treinar cenários de emergência sem nenhum risco físico."
        },
        noticias: [
          { fonte: "PetróleoHoje", manchete: "Fazenda Mamoeiro registra recorde de eficiência operacional e zero emissões de venteio", data: "19/11/2025", link: "#" }
        ]
      },
      rvDisponivel: true,
      rvTipo: "Estação de Gás Natural: Manifold, Vasos Separadores e Skid de Compressão"
    },

    {
      id: "candeias",
      nome: "Campo de Candeias",
      tipo: "oleo",
      metodoElevacao: "BCS",
      metodoNome: "Bombeio Centrífugo Submerso (BCS) & BM",
      operador: "3R Petroleum / Recôncavo E&P",
      municipio: "Candeias / São Sebastião do Passé (BA)",
      status: "Campo Histórico (Marco 1941) em Revitalização",
      formacoes: "Candeias (Folhelhos fraturados e calcários) e Sergi",
      mapX: 360,
      mapY: 480,
      anpData: {
        producaoOleoBblDia: 850,
        producaoGasMilM3Dia: 62.0,
        pocosAtivos: 42,
        pocosInjetores: 8,
        bswMedio: 86.5,
        grauApi: 28.5,
        rgoMedio: 73,
        profundidadeMediaM: 1850,
        volumeAcumuladoMmbo: 285.0,
        historicoProducao12m: [830, 840, 855, 860, 845, 850, 852, 848, 860, 855, 848, 850]
      },
      logistica: {
        escoamento: "Malha de oleodutos integrados até a Refinaria Mataripe (antiga RLAM)",
        instalacoes: "Estação Coletora Central (ECC), parques de tanques e plantas de desidratação e dessalgação",
        equipeLocal: "Equipe multidisciplinar de produção e centro integrado de operações remotas",
        pesquisaInstituicoes: ["UFBA", "SENAI CIMATEC", "Laboratório de Petrografia da UFBA"]
      },
      academicPapers: [
        {
          titulo: "Evolução Histórica e Desafios da Revitalização do Primeiro Campo Comercial do Brasil: 85 Anos de Candeias",
          tipo: "Tese de Doutorado",
          autor: "Silva, A. P. B.",
          ano: 2025,
          instituicao: "UFBA - Geologia",
          resumo: "Análise profunda da maturidade geológica, permeabilidade secundária por fraturamento e aplicação de recuperação terciária (EOR).",
          link: "#"
        }
      ],
      midia: {
        entrevistaExpert: {
          entrevistado: "Prof. Dr. Clóvis Santana - Geólogo Historiador do Petróleo",
          cargo: "Professor Emérito UFBA",
          tema: "A Descoberta de Candeias em 1941 e o Nascimento da Indústria Petrolífera Nacional",
          duracao: "14:10 min",
          trechoTranscricao: "Candeias provou a viabilidade das bacias intracontinentais do Brasil. O desafio de hoje não é mais descobrir, mas extrair a última gota com sustentabilidade...",
          audioUrl: "simulated_audio_candeias.mp3"
        },
        depoimentoTrabalhador: {
          autor: "Joaquim Costa - Aposentado e Consultor",
          tempoAtuacao: "35 anos de campo",
          depoimento: "Meu pai trabalhou em Candeias nos anos 50, e eu me aposentei lá. Ver o campo modelado em 3D para as novas gerações de estudantes é emocionante."
        },
        noticias: [
          { fonte: "Agência Estado", manchete: "Candeias atinge marco histórico com novo projeto de injeção de água desmineralizada", data: "10/01/2026", link: "#" }
        ]
      },
      rvDisponivel: true,
      rvTipo: "Ambiente Base Histórico & Poços com BCS de Alta Vazão"
    },

    {
      id: "miranga",
      nome: "Campo de Miranga",
      tipo: "transicao",
      metodoElevacao: "GasLift",
      metodoNome: "Gas Lift Contínuo & Potencial CCUS",
      operador: "Petrosynergy / Maha Energy",
      municipio: "Pojuca / Catu (BA)",
      status: "Campo Maduro com Piloto de CCUS",
      formacoes: "Sergi e Água Grande",
      mapX: 430,
      mapY: 410,
      anpData: {
        producaoOleoBblDia: 680,
        producaoGasMilM3Dia: 95.0,
        pocosAtivos: 31,
        pocosInjetores: 6,
        bswMedio: 82.0,
        grauApi: 30.5,
        rgoMedio: 140,
        profundidadeMediaM: 1600,
        volumeAcumuladoMmbo: 198.0,
        historicoProducao12m: [660, 670, 675, 680, 690, 685, 680, 682, 678, 685, 680, 680]
      },
      logistica: {
        escoamento: "Conexão por gasoduto e oleoduto com manifold de alta pressão para injeção de gás",
        instalacoes: "Central de compressores de Gas Lift de 1200 HP e estações coletoras automatizadas",
        equipeLocal: "Equipe técnica dedicada a integridade de poços de injeção e monitoramento geológico",
        pesquisaInstituicoes: ["Consórcio CCUS Brasil", "UFBA", "SENAI CIMATEC"]
      },
      academicPapers: [
        {
          titulo: "Viabilidade Técnica do Armazenamento Geológico de CO2 no Campo de Miranga para Descarbonização do Polo de Camaçari",
          tipo: "Artigo Especializado",
          autor: "Gomes, T. & Sampaio, M.",
          ano: 2025,
          instituicao: "International Journal of Greenhouse Gas Control",
          resumo: "Capacidade estimada de confinamento estático de 18 milhões de toneladas de CO2 na Formação Água Grande com integridade comprovada de selo da Formação Candeias.",
          link: "#"
        }
      ],
      midia: {
        entrevistaExpert: {
          entrevistado: "Dra. Luciana Viana - Pesquisadora de Captura de Carbono",
          cargo: "Líder de Projetos de Transição Energética",
          tema: "Como os Reservatórios Maduros do Recôncavo Podem Viabilizar o Hub de Carbono da Bahia",
          duracao: "09:30 min",
          trechoTranscricao: "Miranga possui uma das melhores combinações de volume poroso esgotado e proximidade com as fontes emissoras de Camaçari...",
          audioUrl: "simulated_audio_miranga.mp3"
        },
        depoimentoTrabalhador: {
          autor: "Renato Dantas - Operador de Injeção de Gás",
          tempoAtuacao: "12 anos",
          depoimento: "Operar o Gas Lift exige monitorar constantemente a pressão na cabeça do poço e o congelamento das válvulas de expansão."
        },
        noticias: [
          { fonte: "Valor Econômico", manchete: "Consórcio propõe primeiro projeto integrado de estocagem de CO2 do Nordeste em Miranga", data: "05/03/2026", link: "#" }
        ]
      },
      rvDisponivel: true,
      rvTipo: "Simulador de Injeção de Gas Lift e Piloto de Poço Injetor de CO2"
    },

    {
      id: "taquipe",
      nome: "Campo de Taquipe",
      tipo: "oleo",
      metodoElevacao: "BCP",
      metodoNome: "Bomba de Cavidades Progressivas (BCP)",
      operador: "Carmo Energy / Operador Independente",
      municipio: "São Sebastião do Passé / Pojuca (BA)",
      status: "Em Produção (Óleo Parafínico)",
      formacoes: "Taquipe e Ilhas",
      mapX: 390,
      mapY: 450,
      anpData: {
        producaoOleoBblDia: 310,
        producaoGasMilM3Dia: 8.0,
        pocosAtivos: 16,
        pocosInjetores: 1,
        bswMedio: 74.0,
        grauApi: 24.8,
        rgoMedio: 25,
        profundidadeMediaM: 1100,
        volumeAcumuladoMmbo: 42.0,
        historicoProducao12m: [300, 305, 308, 312, 310, 315, 310, 308, 312, 310, 309, 310]
      },
      logistica: {
        escoamento: "Linhas de fluxo com aquecimento por vapor e transporte por carretas com isolamento térmico",
        instalacoes: "Cabeçotes de acionamento de BCP de alto torque, caldeiras de injeção térmica",
        equipeLocal: "Equipe de operações especializadas no manuseio de elastômeros e controle de viscosidade",
        pesquisaInstituicoes: ["UFBA - Núcleo de Reologia de Fluidos de Petróleo"]
      },
      academicPapers: [
        {
          titulo: "Comportamento de Elastômeros Nitrílicos em Poços de BCP com Alta Temperatura e Parafina em Taquipe",
          tipo: "Dissertação de Mestrado",
          autor: "Nogueira, F. H.",
          ano: 2024,
          instituicao: "UFBA",
          resumo: "Avaliação experimental da degradação térmica e ataque químico de solventes nas bombas de cavidades progressivas.",
          link: "#"
        }
      ],
      midia: {
        entrevistaExpert: {
          entrevistado: "Eng. Mário Vasconcelos - Especialista em BCP",
          cargo: "Engenheiro de Aplicação",
          tema: "Seleção de Rotores e Estatores para Petróleo Pesado e Parafínico",
          duracao: "07:15 min",
          trechoTranscricao: "Em óleos com alto ponto de fluidez como em Taquipe, o BCP tem uma eficiência volumétrica muito superior ao BM tradicional...",
          audioUrl: "simulated_audio_taquipe.mp3"
        },
        depoimentoTrabalhador: {
          autor: "Antônio Cerqueira - Mecânico de Bombas",
          tempoAtuacao: "20 anos",
          depoimento: "Ajustar o torque da cabeça de acionamento é uma arte. Se errar a rotação, o elastômero queima em menos de 48 horas."
        },
        noticias: [
          { fonte: "Portal da Energia", manchete: "Taquipe adota novo sistema de monitoramento de vibração e temperatura em poços BCP", data: "18/12/2025", link: "#" }
        ]
      },
      rvDisponivel: true,
      rvTipo: "Ambiente BCP: Cabeçote de Acionamento de Superfície e Bomba Submersa"
    },

    {
      id: "aguagrande",
      nome: "Campo de Água Grande",
      tipo: "oleo",
      metodoElevacao: "BCS",
      metodoNome: "Bombeio Centrífugo Submerso (BCS)",
      operador: "3R Petroleum / Recôncavo E&P",
      municipio: "Catu / Pojuca (BA)",
      status: "Gigante Maduro em Recuperação Secundária",
      formacoes: "Água Grande (Arenito eólio super permeável)",
      mapX: 440,
      mapY: 370,
      anpData: {
        producaoOleoBblDia: 1450,
        producaoGasMilM3Dia: 82.0,
        pocosAtivos: 38,
        pocosInjetores: 14,
        bswMedio: 91.2,
        grauApi: 39.5, // Óleo leve premium
        rgoMedio: 56,
        profundidadeMediaM: 1350,
        volumeAcumuladoMmbo: 320.0,
        historicoProducao12m: [1420, 1435, 1460, 1450, 1470, 1455, 1445, 1450, 1460, 1450, 1448, 1450]
      },
      logistica: {
        escoamento: "Oleoduto tronco de 10 polegadas até o terminal marítimo de Madre de Deus (TEMADRE)",
        instalacoes: "Planta de separação trifásica automatizada, tratamento e reinjeção de água produzida",
        equipeLocal: "Centro Integrado de Gestão de Reservatório e telemetria de subsuperfície",
        pesquisaInstituicoes: ["UFBA", "SENAI CIMATEC"]
      },
      academicPapers: [
        {
          titulo: "Geometria Deposicional e Permeabilidade Relativa dos Arenitos Eólicos da Formação Água Grande",
          tipo: "Artigo de Geociências",
          autor: "Castro, R. & Albuquerque, R.",
          ano: 2023,
          instituicao: "Revista Brasileira de Geociências",
          resumo: "Estudo dos canais e dunas eólicas e a resposta à varredura de água em projetos maduros de injeção.",
          link: "#"
        }
      ],
      midia: {
        entrevistaExpert: {
          entrevistado: "Eng. Patrícia Teles - Gerente de Reservatórios",
          cargo: "Especialista em Recuperação Secundária",
          tema: "Gerenciamento de BSW Elevado (>90%) e Eficiência Econômica do BCS em Água Grande",
          duracao: "12:00 min",
          trechoTranscricao: "Quando você produz 90% de água e 10% de óleo de alta qualidade, o segredo é o consumo energético por barril de líquido total...",
          audioUrl: "simulated_audio_aguagrande.mp3"
        },
        depoimentoTrabalhador: {
          autor: "Geraldo Neves - Operador de Tratamento de Água",
          tempoAtuacao: "22 anos",
          depoimento: "A reinjeção da água nos reservatórios protege os mananciais superficiais e ainda mantém a pressão da jazida."
        },
        noticias: [
          { fonte: "Broadcast Energia", manchete: "Água Grande moderniza variadores de velocidade de alta tensão nos conjuntos de BCS", data: "28/09/2025", link: "#" }
        ]
      },
      rvDisponivel: true,
      rvTipo: "Simulador de BCS: Transformadores, VSD e Sensor de Fundo de Poço"
    },

    {
      id: "buracica",
      nome: "Campo de Buracica",
      tipo: "oleo",
      metodoElevacao: "BM",
      metodoNome: "Bombeio Mecânico com Tratamento Térmico",
      operador: "Petrosynergy",
      municipio: "Alagoinhas / Teodoro Sampaio (BA)",
      status: "Em Produção Contínua",
      formacoes: "Sergi e Candeias",
      mapX: 410,
      mapY: 280,
      anpData: {
        producaoOleoBblDia: 280,
        producaoGasMilM3Dia: 6.5,
        pocosAtivos: 14,
        pocosInjetores: 0,
        bswMedio: 71.0,
        grauApi: 31.0,
        rgoMedio: 23,
        profundidadeMediaM: 1050,
        volumeAcumuladoMmbo: 38.0,
        historicoProducao12m: [270, 275, 280, 285, 280, 278, 282, 280, 284, 280, 279, 280]
      },
      logistica: {
        escoamento: "Escoamento rodoviário misto para central de tancagem de Alagoinhas",
        instalacoes: "Tanques de lavagem com aquecedores a gás, unidades de bombeio mecânico convencionais",
        equipeLocal: "Equipe técnica regional compartilhada com Quiambina",
        pesquisaInstituicoes: ["UFBA"]
      },
      academicPapers: [
        {
          titulo: "Avaliação do Uso de Inibidores Químicos de Incrustação e Parafina em Poços Produtores de Buracica",
          tipo: "TCC de Engenharia Química",
          autor: "Pinheiro, D. S.",
          ano: 2024,
          instituicao: "UFBA",
          resumo: "Testes laboratoriais de ponto de névoa e escoamento com dosagens controladas de polímeros dispersantes.",
          link: "#"
        }
      ],
      midia: {
        entrevistaExpert: {
          entrevistado: "Químico Industrial Jorge Amado",
          cargo: "Especialista em Tratamento de Petróleo",
          tema: "Desemulsificação e Dessalinização Térmica em Campos Terrestres Baianos",
          duracao: "06:40 min",
          trechoTranscricao: "Sem o aquecimento prévio nos tanques de lavagem, o óleo de Buracica não atinge a especificação regulatória de BSW < 1% para entrega...",
          audioUrl: "simulated_audio_buracica.mp3"
        },
        depoimentoTrabalhador: {
          autor: "Waldir Santos - Operador de Caldeira",
          tempoAtuacao: "15 anos",
          depoimento: "A temperatura é a alma do negócio aqui. Controlamos grau a grau para não perder óleo leve por evaporação."
        },
        noticias: [
          { fonte: "Bahia Econômica", manchete: "Buracica implementa queimadores de alta eficiência reduzindo consumo de combustível em 22%", data: "11/07/2025", link: "#" }
        ]
      },
      rvDisponivel: true,
      rvTipo: "Unidade de Bombeio Mecânico e Tanque Aquecedor"
    },

    {
      id: "domjoao",
      nome: "Campo de Dom João",
      tipo: "oleo",
      metodoElevacao: "BM",
      metodoNome: "Bombeio Mecânico Raso & Áreas Alagadiças",
      operador: "Origem Energia",
      municipio: "São Francisco do Conde / Santo Amaro (BA)",
      status: "Campo Raso em Área Costeira",
      formacoes: "Sergi e Ilhas",
      mapX: 330,
      mapY: 530,
      anpData: {
        producaoOleoBblDia: 540,
        producaoGasMilM3Dia: 15.0,
        pocosAtivos: 35,
        pocosInjetores: 4,
        bswMedio: 88.0,
        grauApi: 38.0,
        rgoMedio: 28,
        profundidadeMediaM: 250, // Muito raso!
        volumeAcumuladoMmbo: 76.0,
        historicoProducao12m: [530, 535, 545, 540, 550, 542, 538, 540, 545, 540, 538, 540]
      },
      logistica: {
        escoamento: "Duto direto para o Terminal de Madre de Deus com proteção ambiental em manguezal",
        instalacoes: "Bases elevadas sobre palafitas de concreto em áreas de maré, mini-unidades de bombeio mecânico",
        equipeLocal: "Equipe especializada em segurança ambiental aquática e monitoramento de manguezais",
        pesquisaInstituicoes: ["UFBA - Instituto de Biologia e Geociências", "SENAI CIMATEC"]
      },
      academicPapers: [
        {
          titulo: "Gestão Socioambiental e Monitoramento de Manguezais em Campos de Petróleo Terrestres Costeiros: Lições de Dom João",
          tipo: "Artigo ESG",
          autor: "Barbosa, L. & Oliveira, F.",
          ano: 2024,
          instituicao: "Revista de Gestão Ambiental e Sustentabilidade",
          resumo: "Protocolos de proteção da Baía de Todos os Santos em operações contínuas com mais de 70 anos de história.",
          link: "#"
        }
      ],
      midia: {
        entrevistaExpert: {
          entrevistado: "Bióloga Dra. Ana Paula Matos",
          cargo: "Consultora Ambiental de Licenciamento INEMA",
          tema: "Licenciamento e Barreiras de Contenção em Campos Intertidais no Recôncavo",
          duracao: "08:10 min",
          trechoTranscricao: "Dom João é um laboratório vivo de como a engenharia de petróleo e a ecologia costeira podem coexistir com planos rigorosos de emergência...",
          audioUrl: "simulated_audio_domjoao.mp3"
        },
        depoimentoTrabalhador: {
          autor: "Edvaldo Miranda - Patroleiro e Operador Náutico",
          tempoAtuacao: "19 anos",
          depoimento: "A gente acessa muitos poços de barco nas marés cheias. É uma operação única em todo o Brasil terrestre."
        },
        noticias: [
          { fonte: "A Tarde", manchete: "Dom João recebe prêmio de excelência socioambiental por projeto de conservação de mariscos", data: "04/04/2026", link: "#" }
        ]
      },
      rvDisponivel: true,
      rvTipo: "Mini-Unidade de Bombeio Raso sobre Plataforma Elevada"
    },

    {
      id: "opc_blocos",
      nome: "Blocos em Oferta Permanente (OPC ANP)",
      tipo: "opc",
      metodoElevacao: "Exploratorio",
      metodoNome: "Áreas de Concessão e Acumulações Marginais",
      operador: "Disponível para Habilitação na ANP (Ciclo OPC)",
      municipio: "Setores REC-T da Bacia do Recôncavo (Vários)",
      status: "Oferta Permanente de Concessão Aberta",
      formacoes: "Arenitos Sergi, Candeias, Maracangalha e embasamento",
      mapX: 450,
      mapY: 210,
      anpData: {
        producaoOleoBblDia: 0,
        producaoGasMilM3Dia: 0,
        pocosAtivos: 0,
        pocosInjetores: 0,
        bswMedio: 0,
        grauApi: 34.0,
        rgoMedio: 0,
        profundidadeMediaM: 1700,
        volumeAcumuladoMmbo: 0,
        historicoProducao12m: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
      },
      logistica: {
        escoamento: "A ser planejado no Plano de Desenvolvimento (PD) inicial após a arrematação no certame",
        instalacoes: "Poços exploratórios pioneiros tamponados e dados sísmicos 2D/3D no BDEP/ANP",
        equipeLocal: "Equipes de avaliação geológica e estruturação de propostas financeiras de bônus",
        pesquisaInstituicoes: ["UFBA - Núcleo de Modelagem de Bacias", "ANP"]
      },
      academicPapers: [
        {
          titulo: "Oportunidades Exploratórias e Potencial Residual em Blocos Terrestres da Oferta Permanente na Bacia do Recôncavo",
          tipo: "Relatório Técnico",
          autor: "Albuquerque, R. & ANP Técnica",
          ano: 2025,
          instituicao: "Boletim de Geociências da ANP",
          resumo: "Mapeamento de trapas estratigráficas e falhas antitéticas nos setores periféricos do Graben do Recôncavo.",
          link: "#"
        }
      ],
      midia: {
        entrevistaExpert: {
          entrevistado: "Dr. Marcelo Dantas - Diretor de Rodadas da ANP",
          cargo: "Especialista em Regulação da Oferta Permanente",
          tema: "Como Pequenos e Médios Operadores Podem Participar da OPC Terrestre",
          duracao: "10:30 min",
          trechoTranscricao: "A Oferta Permanente dinamizou o Recôncavo. Com garantias financeiras ajustadas para operadoras independentes, mais de 20 blocos já foram reativados...",
          audioUrl: "simulated_audio_opc.mp3"
        },
        depoimentoTrabalhador: {
          autor: "Juliana Mendes - Geofísica de Novos Negócios",
          tempoAtuacao: "8 anos",
          depoimento: "Acesso rápido aos dados públicos do BDEP e aos relatórios do PCED permite que a gente monte o modelo do prospecto em dias, e não meses."
        },
        noticias: [
          { fonte: "ANP Notícias", manchete: "ANP publica novo edital do ciclo da Oferta Permanente com 12 setores terrestres no Recôncavo", data: "15/02/2026", link: "#" }
        ]
      },
      rvDisponivel: false,
      rvTipo: "Mapeamento Sísmico 3D Subterrâneo"
    }
  ],

  // 11 Eixos Temáticos Transversais (Proposta Seção 6.2.3 & 6.6)
  thematicModules: [
    {
      id: "mod-1",
      titulo: "1. Gestão Técnica e Operacional",
      icone: "wrench",
      resumo: "Configuração do sistema de produção, parâmetros de poço, medição fiscal, capacidade, perdas e integridade.",
      topicos: [
        "Curvas IPR (Inflow Performance Relationship) e VLP nos reservatórios Sergi e Candeias",
        "Dimensionamento de bombas de fundo e ajuste de curso/frequência de golpes",
        "Medição multifásica, calibração de medidores e cálculo de BSW em linha",
        "Prevenção e mitigação de perdas de carga e perdas por atrito em colunas de produção"
      ]
    },
    {
      id: "mod-2",
      titulo: "2. Inventário e Gestão de GEE (Descarbonização)",
      icone: "leaf",
      resumo: "Fontes de Escopo 1 e 2, combate ao venteio e queima em flare, emissões fugitivas de metano e eficiência energética.",
      topicos: [
        "Metodologia GHG Protocol e fatores de emissão específicos para bacias terrestres brasileiras",
        "Detecção e reparo de vazamentos (LDAR) com termografia óptica de gás (OGI)",
        "Eletrificação de unidades de bombeio mecânico com substituição de motores a diesel por rede",
        "Projetos de queima zero em flare com geração térmica distribuída no próprio campo"
      ]
    },
    {
      id: "mod-3",
      titulo: "3. Conteúdo Local e Cadeia Produtiva Baiana",
      icone: "truck",
      resumo: "Identificação de bens e serviços, origem de equipamentos, regras da ANP e fomento a fornecedores regionais.",
      topicos: [
        "Rito de certificação de Conteúdo Local sob as Resoluções ANP aplicáveis a campos terrestres",
        "Mapeamento de oficinas de usinagem, fabricantes de hastes e transportadores no Recôncavo",
        "Evidências comprobatórias e elaboração do Relatório de Conteúdo Local (RCL)",
        "Oportunidades de compras conjuntas entre operadores independentes para redução de custos"
      ]
    },
    {
      id: "mod-4",
      titulo: "4. Gestão Regulatória e Linha do Tempo do Ativo",
      icone: "scale",
      resumo: "Ciclo de vida do campo: da Oferta Permanente (OPC) à aprovação do Plano de Desenvolvimento (PD) e descomissionamento.",
      topicos: [
        "Passo a passo para habilitação de operadora independente na Oferta Permanente da ANP",
        "Estruturação do Plano de Desenvolvimento (PD) conforme a Resolução ANP nº 17/2015",
        "Procedimentos para notificação de início (NIP) e término (NCP) de intervenção/perfuração",
        "Rito para cessão de direitos contratuais (Farm-in / Farm-out) e anuência prévia da ANP"
      ]
    },
    {
      id: "mod-5",
      titulo: "5. ESG, Meio Ambiente e Relações Comunitárias",
      icone: "users",
      resumo: "Gestão hídrica, descarte e reinjeção de água produzida, licenciamento INEMA/IBAMA e relação com proprietários de terras.",
      topicos: [
        "Licenciamento ambiental estadual (LP, LI, LO) junto ao INEMA-Bahia para poços terrestres",
        "Acordos de servidão de passagem e indenização a proprietários de terras no Recôncavo",
        "Tratamento de efluentes oleosos e sistemas de reinjeção para manutenção de aquíferos profundos",
        "Programas de comunicação social, geração de empregos locais e valor compartilhado"
      ]
    },
    {
      id: "mod-6",
      titulo: "6. Segurança Operacional e Integridade (SGSO)",
      icone: "shield-alert",
      resumo: "Práticas recomendadas de SGSO/ANP, barreiras de segurança, permissões de trabalho (PT) e planos de emergência.",
      topicos: [
        "Aplicação das 17 práticas de gestão do Sistema de Gestão de Segurança Operacional (SGSO)",
        "Análise Preliminar de Risco (APR) e bloqueio/travamento elétrico e mecânico (LOTO)",
        "Barreiras primárias e secundárias de poço: BOPs de intervenção terrestre e válvulas de retenção",
        "Simulados de atendimento a incidentes de vazamento em linhas de superfície e carretas"
      ]
    },
    {
      id: "mod-7",
      titulo: "7. Manutenção, Confiabilidade e Sobressalentes",
      icone: "activity",
      resumo: "Planos preventivos, preditivos e corretivos, modos de falha (FMEA) e gestão de estoque crítico.",
      topicos: [
        "Análise preditiva por vibração em redutores e mancais de unidades de bombeio mecânico",
        "Interpretação e histórico de cartas dinamométricas digitais para programação de workover",
        "Inspeção eletromagnética e de partículas magnéticas em colunas de hastes de bombeio",
        "Gestão de sobressalentes compartilhados: rotores/estatores de BCP e vedações especiais"
      ]
    },
    {
      id: "mod-8",
      titulo: "8. Fornecedores, Logística e Transporte de Óleo",
      icone: "navigation",
      resumo: "Qualificação, contratação, interfaces operacionais, transporte por carretas isotérmicas e pontos de entrega.",
      topicos: [
        "Logística de frotas de carretas tanques: rastreamento por GPS e tempo de carregamento",
        "Critérios de aceitação e especificação de BSW e teor de sal no recebimento de petróleo",
        "Contratos padrão de prestação de serviços de sonda terrestre (Workover e Pulling)",
        "Integração com o Mercado de Demandas e Competências do Portal PCED"
      ]
    },
    {
      id: "mod-9",
      titulo: "9. Economia do Ativo, OPEX e Poços Marginais",
      icone: "dollar-sign",
      resumo: "Lifting cost ($/bbl), custos fixos e variáveis, cálculo de royalties e viabilidade econômica de poços maduros.",
      topicos: [
        "Metodologia para cálculo de Custo de Elevação (Lifting Cost) específico para campos terrestres",
        "Impacto da tarifa de energia elétrica e otimização por meio de geração fotovoltaica no campo",
        "Determinação do limite econômico de produção e corte de água (BSW crítico)",
        "Incentivos fiscais e redução de alíquotas de royalties da ANP para acumulações marginais"
      ]
    },
    {
      id: "mod-10",
      titulo: "10. Descomissionamento, Devolução e Reuso",
      icone: "refresh-cw",
      resumo: "Plano de Desativação de Instalações (PDI), tamponamento e abandono de poços (P&A) e reaproveitamento do subsolo.",
      topicos: [
        "Resolução ANP nº 817/2020: Diretrizes para o PDI em campos terrestres maduros",
        "Técnicas de colocação de tampões de cimento e testes de pressão positiva/negativa em poços abandonados",
        "Remediação de solos e recuperação de passivos ambientais em antigas bacias de lama",
        "Avaliação de reuso da infraestrutura superficial e poços existentes para CCUS ou geotermia"
      ]
    },
    {
      id: "mod-11",
      titulo: "11. Inovação, Transição e Tecnologias de Subsolo",
      icone: "cpu",
      resumo: "Sensores IoT, inteligência artificial preditiva, gêmeos digitais e conversão de reservatórios para novos usos.",
      topicos: [
        "Implantação de sensores IoT de baixo custo para telemetria contínua de cabeça de poço",
        "Modelos preditivos baseados em Machine Learning para antecipar rompimento de hastes",
        "Gêmeo Digital (Digital Twin) do campo acoplado aos modelos geológicos 3D",
        "Metodologias de screening multicritério para estocagem subterrânea de CO2, H2 e gás natural"
      ]
    }
  ],

  // Tecnologias de Novos Usos e Matriz Multicritério para o Simulador (Proposta Seção 6.3)
  screeningTechnologies: [
    {
      id: "ccus",
      nome: "Armazenamento Geológico de Carbono (CCUS)",
      descricao: "Captura industrial de CO2 no Polo Petroquímico de Camaçari e injeção subterrânea permanente em reservatórios depletados (Fm. Sergi e Água Grande) ou aquíferos salinos profundos.",
      tag: "Descarbonização",
      potencialBacia: "Muito Alto (18-25 milhões t CO2)",
      cor: "var(--color-emerald)",
      criteriosBase: {
        geologiaSelo: 92,
        viabilidadeTecnica: 88,
        superficieDutos: 82,
        meioAmbiente: 90,
        segurancaRiscos: 84,
        aspectosSociais: 85,
        economiaCapex: 72,
        regulacaoMarco: 75
      },
      dataGaps: [
        "Necessidade de reinterpretação sísmica 3D focada em integridade de falhas e escape vertical",
        "Testes laboratoriais de reatividade geoquímica da rocha-selo (Folhelho Candeias) sob CO2 supercrítico",
        "Definição do marco legal de responsabilidade de longo prazo pós-fechamento do poço"
      ]
    },
    {
      id: "h2",
      nome: "Armazenamento Geológico de Hidrogênio (H2)",
      descricao: "Estocagem subterrânea em larga escala de hidrogênio verde ou azul em formações porosas e cavernas para balanceamento sazonal da matriz renovável da Bahia.",
      tag: "Vetor Energético",
      potencialBacia: "Moderado a Alto (Pioneiro)",
      cor: "var(--color-violet)",
      criteriosBase: {
        geologiaSelo: 78,
        viabilidadeTecnica: 70,
        superficieDutos: 65,
        meioAmbiente: 92,
        segurancaRiscos: 74,
        aspectosSociais: 82,
        economiaCapex: 58,
        regulacaoMarco: 50
      },
      dataGaps: [
        "Verificação de consumo microbiano do H2 por bactérias metanogênicas e sulfatorredutoras no reservatório",
        "Ensaios de fragilização por hidrogênio nos aços das colunas de revestimento existentes",
        "Regulação técnica e metrológica nacional específica para injeção de H2 no subsolo"
      ]
    },
    {
      id: "ugs",
      nome: "Armazenamento Subterrâneo de Gás Natural (UGS)",
      descricao: "Uso de reservatórios depletados para armazenar gás natural, garantindo segurança de suprimento termelétrico e flexibilidade operacional à malha baiana.",
      tag: "Segurança Energética",
      potencialBacia: "Consolidado (Excelente aderência)",
      cor: "var(--color-azure)",
      criteriosBase: {
        geologiaSelo: 95,
        viabilidadeTecnica: 94,
        superficieDutos: 90,
        meioAmbiente: 80,
        segurancaRiscos: 88,
        aspectosSociais: 86,
        economiaCapex: 82,
        regulacaoMarco: 88
      },
      dataGaps: [
        "Cálculo preciso do volume de gás de almofada (cushion gas) necessário para manter a pressão mínima de entrega",
        "Avaliação de integridade dos poços antigos tamponados na área de drenagem"
      ]
    },
    {
      id: "caes",
      nome: "Armazenamento de Energia por Ar Comprimido (CAES)",
      descricao: "Compressão de ar atmosférico usando excedente de geração eólica e solar da Bahia para armazenamento no subsolo e expansão em turbinas nos horários de pico.",
      tag: "Armazenamento Mecânico",
      potencialBacia: "Seletivo (Zonas Rasas Permeáveis)",
      cor: "var(--color-cyan)",
      criteriosBase: {
        geologiaSelo: 72,
        viabilidadeTecnica: 68,
        superficieDutos: 70,
        meioAmbiente: 88,
        segurancaRiscos: 80,
        aspectosSociais: 84,
        economiaCapex: 64,
        regulacaoMarco: 60
      },
      dataGaps: [
        "Comportamento termomecânico cíclico das rochas areníticas sob variações bruscas de temperatura",
        "Mapeamento de aquíferos com alta transmissividade e confinamento estanque"
      ]
    },
    {
      id: "eor",
      nome: "Continuidade Produtiva & Recuperação Avançada (EOR)",
      descricao: "Extensão da vida útil com perfuração infill, injeção de água tratada, polímeros e métodos térmicos para recuperar óleo remanescente antes do fechamento.",
      tag: "Produção Sustentável",
      potencialBacia: "Imediato / Em Andamento",
      cor: "var(--color-primary)",
      criteriosBase: {
        geologiaSelo: 96,
        viabilidadeTecnica: 95,
        superficieDutos: 94,
        meioAmbiente: 74,
        segurancaRiscos: 90,
        aspectosSociais: 88,
        economiaCapex: 85,
        regulacaoMarco: 95
      },
      dataGaps: [
        "Mapeamento de saturação residual de óleo (Sor) por testes de poço de pulso",
        "Disponibilidade de água compatível para projetos de polímeros em larga escala"
      ]
    }
  ],

  // Ritos Regulatórios ANP (Painel da Regulação / Whiteboard Frame 4)
  regulatoryMilestones: [
    {
      fase: "1. Oferta Permanente (OPC)",
      titulo: "Habilitação, Garantias e Certame da ANP",
      prazoMedio: "2 a 4 meses",
      orgao: "ANP - Superintendência de Promoção de Licitações (SPL)",
      descricao: "Habilitação técnica e jurídica da empresa independente, apresentação de garantia de oferta e declaração de interesse pelo setor em oferta pública.",
      entregaveis: ["Certidão de habilitação A ou B", "Depósito de garantia bancária", "Bônus de assinatura"]
    },
    {
      fase: "2. Contrato & Cessão",
      titulo: "Assinatura do Contrato e Transferência de Direitos",
      prazoMedio: "3 a 6 meses",
      orgao: "ANP / MME",
      descricao: "Homologação do resultado da rodada, emissão do contrato de concessão ou aprovação da cessão de direitos (Farm-in) em caso de aquisição de campo existente.",
      entregaveis: ["Contrato de Concessão assinado", "Anuência prévia da ANP", "Garantia de abandono"]
    },
    {
      fase: "3. Plano de Desenvolvimento (PD)",
      titulo: "Aprovação do Plano de Desenvolvimento e Revisão Técnica",
      prazoMedio: "6 a 12 meses",
      orgao: "ANP - Superintendência de Desenvolvimento e Produção (SDP)",
      descricao: "Documento mestre detalhando a estratégia de drenagem do reservatório, estimativa de reservas, instalações de superfície, curva de produção e investimentos previstos.",
      entregaveis: ["Estudo de reservas 1P/2P/3P", "Diagrama de fluxo de processo", "Cronograma físico-financeiro"]
    },
    {
      fase: "4. Licenciamento Ambiental",
      titulo: "Licenças Prévias, de Instalação e Operação (LP, LI, LO)",
      prazoMedio: "6 a 18 meses",
      orgao: "INEMA (Bahia) / IBAMA",
      descricao: "Estudos de impacto ambiental (EIA/RIMA ou RAS/RCA), audiências públicas, anuência dos municípios e outorga para uso de água e descarte.",
      entregaveis: ["Licença de Operação (LO) válida", "Plano de Emergência Individual (PEI)", "Outorga de efluentes"]
    },
    {
      fase: "5. Perfuração e Intervenção",
      titulo: "Notificação de Início (NIP) e Conclusão de Perfuração (NCP)",
      prazoMedio: "Conforme cronograma de sonda",
      orgao: "ANP - Superintendência de Segurança Operacional (SSO)",
      descricao: "Notificação formal antes de descer a sonda de workover ou perfuração, aprovação do programa de poço e conformidade com o SGSO.",
      entregaveis: ["NIP protocolada", "Perfil do poço e testemunhagem", "NCP e teste de produção"]
    },
    {
      fase: "6. Operação & Fiscalização",
      titulo: "Medição Fiscal, Royalties e Conteúdo Local",
      prazoMedio: "Contínuo ao longo da concessão",
      orgao: "ANP / Receita Federal / Municípios",
      descricao: "Envio diário e mensal do Boletim de Produção (BIP), pagamento de royalties e participações especiais, e auditorias de medição e integridade.",
      entregaveis: ["BIP ANP diário", "Guias de Royalties pagas", "Relatório Anual de Conteúdo Local"]
    },
    {
      fase: "7. Descomissionamento (PDI)",
      titulo: "Plano de Desativação e Abandono Permanente (P&A)",
      prazoMedio: "1 a 3 anos no encerramento",
      orgao: "ANP / INEMA",
      descricao: "Execução do tamponamento mecânico e cimentício de poços, remoção de dutos e instalações, remediação de solos e devolução da área à União.",
      entregaveis: ["Aprovação do PDI", "Relatório de Tamponamento de Poços", "Termo de Encerramento e Devolução"]
    }
  ],

  // Rede de Colaboração & Mercado de Demandas (Proposta Seção 6.4)
  collaborationDemands: [
    {
      id: "dem-101",
      titulo: "Otimização de Bombas de Fundo para Óleos com Alto Teor Parafínico",
      autor: "Operador Terrestre Independente (Polo Alagoinhas)",
      categoria: "Engenharia de Elevação / Manutenção",
      status: "Aberta para Parcerias",
      descricao: "Buscamos grupos de pesquisa ou fornecedores com soluções de revestimento cerâmico ou químico para reduzir frequência de travamento de válvulas de bomba de fundo em poços com API 28° e deposição severa de parafina.",
      interessados: 3,
      respostas: [
        { de: "UFBA Petro-GeoLab", proposta: "Podemos realizar ensaios de autoclave e teste com novos copolímeros fluorados em escala piloto." }
      ]
    },
    {
      id: "dem-102",
      titulo: "Aproveitamento de Gás Associado em Poços Isolados para Geração Local",
      autor: "Concessionária do Setor Central do Recôncavo",
      categoria: "Descarbonização / GEE",
      status: "Em Análise de Propostas",
      descricao: "Necessidade de microturbinas ou geradores a gás de pequeno porte (50 a 150 kW) para consumir vazões de gás associado de 1.500 m³/dia atualmente venteadas em baterias remotas.",
      interessados: 5,
      respostas: [
        { de: "SENAI CIMATEC", proposta: "Temos projeto de microrredes e microturbinas bi-combustível aptas para teste de campo em 60 dias." }
      ]
    },
    {
      id: "dem-103",
      titulo: "Caracterização de Risco de Reativação de Falhas para Injeção Piloto de CO2",
      autor: "Consórcio de Transição Energética",
      categoria: "Geomecânica & CCUS",
      status: "Aberta para Parcerias",
      descricao: "Seleção de laboratório acadêmico para modelagem geomecânica 3D do estado de tensões e pressão máxima admissível de injeção no selo Candeias para projeto piloto de CCUS.",
      interessados: 4,
      respostas: []
    }
  ],

  // Termo Jurídico de Autorização e Isenção Técnica (Requisito Explícito do Professor!)
  legalInstrument: {
    titulo: "Termo de Autorização de Divulgação, Cessão Não-Exclusiva e Isenção de Responsabilidade Técnica",
    versao: "1.0 - Salvador, Bahia • 2026",
    artigos: [
      {
        num: "Art. 1º - Do Objeto e Finalidade",
        texto: "O Portal Campo Escola Digital (PCED) e a Rede de Novos Usos dos Reservatórios Geológicos constituem uma plataforma digital aberta de cunho estritamente técnico-científico, acadêmico e educacional, vinculada a instituições de ensino superior e centros de P&D de Salvador, Bahia. O objetivo primário é a formação profissional, redução da curva de aprendizagem e fomento à transição energética em campos terrestres de petróleo e gás."
      },
      {
        num: "Art. 2º - Da Titularidade e Autorização dos Autores",
        texto: "Todo conteúdo acadêmico disponibilizado (incluindo resumos, trabalhos de conclusão de curso, dissertações, teses, artigos e relatórios) é veiculado com autorização prévia de seus respectivos autores ou sob licenças abertas de domínio público institucional (Creative Commons / Open Access). Os direitos patrimoniais e morais originais permanecem integralmente com seus respectivos autores e instituições de origem."
      },
      {
        num: "Art. 3º - Da Origem Pública dos Dados Governamentais (ANP)",
        texto: "As estatísticas de produção, vazões históricas, números de poços e dados cartográficos foram extraídos de bases de dados abertas da Agência Nacional do Petróleo, Gás Natural e Biocombustíveis (ANP), em estrito cumprimento à Lei de Acesso à Informação (Lei Federal nº 12.527/2011) e às normas do Banco de Dados de Exploração e Produção (BDEP)."
      },
      {
        num: "Art. 4º - Da Exclusão e Isenção de Responsabilidade Técnica",
        texto: "O PCED, seus coordenadores, mantenedores, professores e pesquisadores NÃO ASSUMEM QUALQUER RESPONSABILIDADE TÉCNICA, JURÍDICA, OPERACIONAL OU FINANCEIRA por decisões de investimento, perfuração, compra de ativos, projetos de engenharia, despesas de capital (CAPEX) ou planos operacionais adotados por terceiros com base nas simulações, screening, dados geológicos ou estimativas exibidas nesta plataforma. Cabe única e exclusivamente a cada operador, engenheiro, consultoria ou empresa realizar os estudos de engenharia detalhados e assumir a respectiva Anotação de Responsabilidade Técnica (ART/CREA) perante os órgãos competentes."
      },
      {
        num: "Art. 5º - Da Natureza Preliminar do Simulador de Screening",
        texto: "As saídas do Simulador Multicritério de Novos Usos dos Reservatórios Geológicos correspondem a uma análise preliminar de triagem qualitativa e semiquantitativa de TRL intermediário. O simulador não substitui, sob nenhuma hipótese, estudos de simulação de fluxo composicional dinâmico (CMG, Eclipse ou equivalente), estudos geomecânicos laboratoriais ou projetos executivos de engenharia de poço."
      },
      {
        num: "Art. 6º - Da Proteção de Dados (LGPD)",
        texto: "A plataforma observa rigorosamente a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018), resguardando informações de cadastro e permitindo a segregação de dados confidenciais sob Acordos de Confidencialidade (NDA) quando formalmente firmados."
      }
    ]
  }
};

// Expõe os dados para os scripts que verificam window.PCED_DATA
window.PCED_DATA = PCED_DATA;
