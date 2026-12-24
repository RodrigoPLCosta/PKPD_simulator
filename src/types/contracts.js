// @ts-check

/**
 * @typedef {Object} InfusionPreset
 * @property {string} l
 * @property {number | null} v
 */

/**
 * @typedef {Object} TargetLine
 * @property {number} lo
 * @property {number} hi
 */

/**
 * @typedef {Object} Drug
 * @property {string} l
 * @property {string} cat
 * @property {number} dose
 * @property {number} int
 * @property {number} inf
 * @property {number} mic
 * @property {number} vdkg
 * @property {number} hl
 * @property {number} fr
 * @property {Pick<Drug, 'activeName'|'activeFraction'|'vdkg'|'clPerKg'|'pb'|'fr'|'hl'>=} avibactam
 * @property {number=} activeFraction
 * @property {string=} activeName
 * @property {boolean=} fixedClearance
 * @property {boolean=} noFree
 * @property {number=} clPerKg
 * @property {number[][]=} bindingPoints
 * @property {number} pb
 * @property {string} pk
 * @property {string} tgt
 * @property {'tmic' | 'auc' | 'cmax' | 'trough'} tt
 * @property {string} col
 * @property {number} dMin
 * @property {number} dMax
 * @property {number[]} ints
 * @property {number[]} doses
 * @property {InfusionPreset[]} infP
 * @property {string} std
 * @property {string} info
 * @property {string=} warn
 * @property {number=} mgkg
 * @property {number=} defLd
 * @property {number=} defLdInt
 * @property {TargetLine | null=} tl
 */

/**
 * @typedef {Object} ScenarioPatch
 * @property {number=} dose
 * @property {number=} ldMgKg
 * @property {number=} doseMgKg
 * @property {number=} int
 * @property {number=} inf
 * @property {number=} mic
 * @property {number=} gfr
 * @property {number=} wt
 * @property {number=} ld
 * @property {number=} ldInf
 * @property {number=} ldc
 * @property {number=} ldi
 */

/**
 * @typedef {Object} Scenario
 * @property {string} l
 * @property {string} d
 * @property {ScenarioPatch} p
 * @property {string} desc
 */

/**
 * @typedef {Object} UIState
 * @property {number=} scenario Index of the highlighted shortcut only.
 * @property {'fixed'|'catalog'|number} doseSource A number is the exact scenario rate in mg/kg.
 * @property {'fixed'|number} ldSource Independent loading rate in mg/kg or fixed amount.
 * @property {'fixed'|'continuous'} infusionMode
 * @property {string} sel
 * @property {number} dose
 * @property {number} int
 * @property {number} inf
 * @property {number} mic
 * @property {number} gfr
 * @property {number} wt
 * @property {number} ld
 * @property {number} ldInf
 * @property {number} ldc
 * @property {number} ldi
 * @property {boolean} ldOpen
 */

/**
 * @typedef {Object} SimulationPoint
 * @property {number} x
 * @property {number} y
 */

/**
 * @typedef {Object} ScheduleEntry
 * @property {number} t
 * @property {number} d
 */

/**
 * @typedef {Object} Exposure
 * @property {number} cmax
 * @property {number} cmin
 * @property {number | null} maintenancePeak
 * @property {number | null} maintenancePeakMic
 * @property {number | null} pctMIC
 * @property {number | null} pct4MIC
 * @property {number | null} sample
 * @property {number | null} sampleMic
 * @property {number | null} day4Trough
 * @property {number | null} css
 * @property {number | null} freeCss
 * @property {number | null} auc24
 * @property {number} aucSS24
 * @property {number | null} aucMic
 * @property {number | null} freeAucMic
 * @property {number | null} cmaxMic
 * @property {number} cmaxTotalMic
 */

/**
 * @typedef {Exposure & Profile} SimulationResult
 */

/**
 * @typedef {Object} Profile
 * @property {SimulationResult=} avibactam
 * @property {number} mic
 * @property {number} loadingMgKg
 * @property {number} loadingCount
 * @property {number} loadingInterval
 * @property {number | null} sampleTime
 * @property {number | null} day4Time
 * @property {number | null} aucStart
 * @property {boolean} continuous
 * @property {boolean} overlap
 * @property {Exposure} raw
 * @property {SimulationPoint[]} pts
 * @property {SimulationPoint[]} fpts
 * @property {number} cminTime
 * @property {number} cmaxTime
 * @property {number} baseHL
 * @property {number} clearance
 * @property {number} adjHL
 * @property {number} totalH
 * @property {number} intH
 * @property {number} ssStart Start of the last complete maintenance interval (legacy name).
 * @property {ScheduleEntry[]} schedule
 */

/**
 * @typedef {Object} AlertViewModel
 * @property {'warn' | 'danger' | 'ok'} level
 * @property {string[]} sections
 */

/**
 * @typedef {Object} PkInfoCell
 * @property {string} key
 * @property {string} value
 */

/**
 * @typedef {Object} PkInfoViewModel
 * @property {string} title
 * @property {PkInfoCell[]} cells
 * @property {string} target
 * @property {string} reference
 * @property {string | undefined} warning
 */

/**
 * @typedef {Object} ThemeTokens
 * @property {'dark' | 'light'} theme
 * @property {string} themeColor
 * @property {string} axisColor
 * @property {string} gridColor
 * @property {string} borderColor
 * @property {string} tooltipBackground
 * @property {string} tooltipTitle
 * @property {string} tooltipBody
 * @property {string} tooltipBorder
 * @property {string} accent
 * @property {string} success
 * @property {string} warning
 * @property {string} error
 */

export {};
