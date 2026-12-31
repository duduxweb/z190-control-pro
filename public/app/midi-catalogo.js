/* Catálogo de funções MIDI, sem alteração em relação ao painel v0.3.3: os comandos são contrato com z190-midi.js. */
window.Z190_PRESETS = [
  // SISTEMA
  {
    id: 'colorbars_toggle',
    group: 'Sistema',
    label: 'Color Bars — on/off (NOTE)',
    kind: 'toggle',
    noteOnly: true,
    fields: [],
    build: () => ({
      on:  { cmd: 'colorbars on',  throttleMs: 100 },
      off: { cmd: 'colorbars off', throttleMs: 100 },
      label: 'Color Bars'
    })
  },
  {
    id: 'colorbars_toggle_cc',
    group: 'Sistema',
    label: 'Color Bars — on/off (CC via threshold)',
    kind: 'toggle_cc',
    fields: [
      { key:'threshold',  label:'Threshold',  type:'number', def:64 },
      { key:'hysteresis', label:'Hysteresis', type:'number', def:2 },
      { key:'invert',     label:'Inverter lógica', type:'select', options:['não','sim'] }
    ],
    build: (vals) => ({
      on:  { cmd: 'colorbars on',  throttleMs: 100 },
      off: { cmd: 'colorbars off', throttleMs: 100 },
      ccToggle: {
        threshold: Number(vals.threshold??64),
        hysteresis: Number(vals.hysteresis??2),
        invert: (vals.invert==='sim')
      },
      label: 'Color Bars (CC→Toggle)'
    })
  },
  {
    id: 'rec_toggle',
    group: 'Sistema',
    label: 'REC — on/off (NOTE)',
    kind: 'toggle',
    noteOnly: true,
    fields: [],
    build: () => ({
      on:  { cmd: 'rec on',  throttleMs: 100 },
      off: { cmd: 'rec off', throttleMs: 100 },
      label: 'REC'
    })
  },
  {
    id: 'rec_toggle_cc',
    group: 'Sistema',
    label: 'REC — on/off (CC via threshold)',
    kind: 'toggle_cc',
    fields: [
      { key:'threshold',  label:'Threshold',  type:'number', def:64 },
      { key:'hysteresis', label:'Hysteresis', type:'number', def:2 },
      { key:'invert',     label:'Inverter lógica', type:'select', options:['não','sim'] }
    ],
    build: (vals) => ({
      on:  { cmd: 'rec on',  throttleMs: 100 },
      off: { cmd: 'rec off', throttleMs: 100 },
      ccToggle: {
        threshold: Number(vals.threshold??64),
        hysteresis: Number(vals.hysteresis??2),
        invert: (vals.invert==='sim')
      },
      label: 'REC (CC→Toggle)'
    })
  },

  // WHITE BALANCE
  {
    id: 'wb_mode',
    group: 'White Balance',
    label: 'WB Mode (Memory/ATW) — on/off',
    kind: 'toggle',
    fields: [
      { key:'aLabel', label:'Modo A', type:'select', options:['Memory A','Memory B','ATW','Preset'] },
      { key:'bLabel', label:'Modo B', type:'select', options:['Memory A','Memory B','ATW','Preset'] }
    ],
    build: (vals) => ({
      on:  { cmd: `wb-mode "${vals.aLabel||'Memory A'}"`, throttleMs: 120 },
      off: { cmd: `wb-mode "${vals.bLabel||'Memory B'}"`, throttleMs: 120 },
      label: `WB Mode (${vals.aLabel||'A'}↔${vals.bLabel||'B'})`
    })
  },
  {
    id: 'wb_k_snap',
    group: 'White Balance',
    label: 'WB Kelvin (snap — contínuo)',
    kind: 'change',
    fields: [
      { key:'outMin', label:'outMin (K step)', type:'number', def:-300 },
      { key:'outMax', label:'outMax (K step)', type:'number', def:300 },
      { key:'round',  label:'round', type:'number', def:1 },
      { key:'throttleMs', label:'throttleMs', type:'number', def:120 }
    ],
    build: (vals) => ({
      onChange: { cmd: 'wb-k-snap {scaled}', throttleMs: Number(vals.throttleMs||120) },
      scale: { inMin:0, inMax:127, outMin:Number(vals.outMin??-300), outMax:Number(vals.outMax??300), round:Number(vals.round??1) },
      label: 'WB Kelvin Snap (±)'
    })
  },

  // EXPOSIÇÃO
  {
    id: 'iris_step',
    group: 'Exposição',
    label: 'Iris Step (direção pelo sinal)',
    kind: 'change',
    fields: [
      { key:'deadzone', label:'deadzone', type:'number', def:2 },
      { key:'throttleMs', label:'throttleMs', type:'number', def:80 }
    ],
    build: (vals) => ({
      onChange: { cmd: 'iris-step {sign}', throttleMs: Number(vals.throttleMs||80) },
      scale: { inMin:0, inMax:127, outMin:-1, outMax:1, round:1 },
      deadzone: Number(vals.deadzone||2),
      label: 'Iris Step'
    })
  },

  // FOCO/ZOOM
  {
    id: 'af_toggle',
    group: 'Foco/Zoom',
    label: 'AutoFocus — toggle',
    kind: 'toggle',
    fields: [],
    build: () => ({
      on: { cmd: 'af-toggle', throttleMs: 120 },
      off:{ cmd: 'af-toggle', throttleMs: 120 },
      label: 'AF Toggle'
    })
  },
  {
    id: 'zoom_var',
    group: 'Foco/Zoom',
    label: 'Zoom variável (contínuo)',
    kind: 'change',
    fields: [
      { key:'outMin', label:'outMin (vel)', type:'number', def:-30 },
      { key:'outMax', label:'outMax (vel)', type:'number', def:30 },
      { key:'throttleMs', label:'throttleMs', type:'number', def:60 }
    ],
    build: (vals) => ({
      onChange: { cmd: 'zoom-var {scaled}', throttleMs: Number(vals.throttleMs||60) },
      scale: { inMin:0, inMax:16383, outMin:Number(vals.outMin??-30), outMax:Number(vals.outMax??30), round:1 },
      label: 'Zoom Var'
    })
  },

  // CUSTOM
  {
    id: 'custom_toggle',
    group: 'Custom',
    label: 'Custom — toggle',
    kind: 'toggle',
    fields: [
      { key:'cmdOn',  label:'Cmd ON',  type:'text', def:'' },
      { key:'cmdOff', label:'Cmd OFF', type:'text', def:'' },
      { key:'throttleMs', label:'throttleMs', type:'number', def:100 }
    ],
    build: (vals) => ({
      on:  vals.cmdOn  ? { cmd: vals.cmdOn,  throttleMs: Number(vals.throttleMs||100) } : undefined,
      off: vals.cmdOff ? { cmd: vals.cmdOff, throttleMs: Number(vals.throttleMs||100) } : undefined,
      label: 'Custom Toggle'
    })
  },
  {
    id: 'custom_change',
    group: 'Custom',
    label: 'Custom — onChange (contínuo)',
    kind: 'change',
    fields: [
      { key:'cmd', label:'Cmd onChange', type:'text', def:'' },
      { key:'inMin', label:'inMin', type:'number', def:0 },
      { key:'inMax', label:'inMax', type:'number', def:127 },
      { key:'outMin', label:'outMin', type:'number', def:-300 },
      { key:'outMax', label:'outMax', type:'number', def:300 },
      { key:'round', label:'round', type:'number', def:1 },
      { key:'throttleMs', label:'throttleMs', type:'number', def:120 }
    ],
    build: (vals) => ({
      onChange: vals.cmd ? { cmd: vals.cmd, throttleMs: Number(vals.throttleMs||120) } : undefined,
      scale: { inMin:Number(vals.inMin||0), inMax:Number(vals.inMax||127), outMin:Number(vals.outMin||-300), outMax:Number(vals.outMax||300), round:Number(vals.round||1) },
      label: 'Custom Change'
    })
  }
];
