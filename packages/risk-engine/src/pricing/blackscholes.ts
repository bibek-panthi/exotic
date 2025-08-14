/**
 * Black-Scholes analytical pricing and Greeks for vanilla European options
 */

/**
 * Standard normal cumulative distribution function
 */
function normalCDF(x: number): number {
  // Abramowitz and Stegun approximation
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x >= 0 ? 1 : -1;
  const absX = Math.abs(x);

  const t = 1.0 / (1.0 + p * absX);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);

  return 0.5 * (1.0 + sign * y);
}

/**
 * Standard normal probability density function
 */
function normalPDF(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

/**
 * Black-Scholes pricing parameters
 */
export interface BSParams {
  spot: number;
  strike: number;
  timeToMaturity: number; // in years
  riskFreeRate: number;
  dividendYield: number;
  volatility: number;
  optionType: 'CALL' | 'PUT';
}

/**
 * Black-Scholes pricing result with Greeks
 */
export interface BSResult {
  price: number;
  delta: number;
  gamma: number;
  theta: number;
  rho: number;
  vega: number;
  // Higher-order Greeks
  vanna: number;
  volga: number;
  speed: number;
  charm: number;
  color: number;
}

/**
 * Calculate d1 parameter for Black-Scholes
 */
function calculateD1(params: BSParams): number {
  const { spot, strike, timeToMaturity, riskFreeRate, dividendYield, volatility } = params;
  
  const numerator = Math.log(spot / strike) + 
                   (riskFreeRate - dividendYield + 0.5 * volatility * volatility) * timeToMaturity;
  const denominator = volatility * Math.sqrt(timeToMaturity);
  
  return numerator / denominator;
}

/**
 * Calculate d2 parameter for Black-Scholes
 */
function calculateD2(params: BSParams, d1: number): number {
  return d1 - params.volatility * Math.sqrt(params.timeToMaturity);
}

/**
 * Black-Scholes pricing and Greeks calculation
 */
export function blackScholes(params: BSParams): BSResult {
  const { spot, strike, timeToMaturity, riskFreeRate, dividendYield, volatility, optionType } = params;
  
  if (timeToMaturity <= 0) {
    // Handle expiry case
    const intrinsic = optionType === 'CALL' 
      ? Math.max(spot - strike, 0)
      : Math.max(strike - spot, 0);
    
    return {
      price: intrinsic,
      delta: optionType === 'CALL' ? (spot > strike ? 1 : 0) : (spot < strike ? -1 : 0),
      gamma: 0,
      theta: 0,
      rho: 0,
      vega: 0,
      vanna: 0,
      volga: 0,
      speed: 0,
      charm: 0,
      color: 0
    };
  }

  const d1 = calculateD1(params);
  const d2 = calculateD2(params, d1);
  
  const Nd1 = normalCDF(d1);
  const Nd2 = normalCDF(d2);
  const nd1 = normalPDF(d1);
  
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);
  const dividendFactor = Math.exp(-dividendYield * timeToMaturity);
  
  // Price calculation
  let price: number;
  if (optionType === 'CALL') {
    price = spot * dividendFactor * Nd1 - strike * discountFactor * Nd2;
  } else {
    price = strike * discountFactor * normalCDF(-d2) - spot * dividendFactor * normalCDF(-d1);
  }

  // Greeks calculation
  const sqrtT = Math.sqrt(timeToMaturity);
  const volSqrtT = volatility * sqrtT;
  
  // Delta
  const delta = optionType === 'CALL' 
    ? dividendFactor * Nd1
    : dividendFactor * (Nd1 - 1);

  // Gamma (same for calls and puts)
  const gamma = dividendFactor * nd1 / (spot * volSqrtT);

  // Theta
  let theta: number;
  if (optionType === 'CALL') {
    theta = (-spot * dividendFactor * nd1 * volatility / (2 * sqrtT) -
             riskFreeRate * strike * discountFactor * Nd2 +
             dividendYield * spot * dividendFactor * Nd1) / 365;
  } else {
    theta = (-spot * dividendFactor * nd1 * volatility / (2 * sqrtT) +
             riskFreeRate * strike * discountFactor * normalCDF(-d2) -
             dividendYield * spot * dividendFactor * normalCDF(-d1)) / 365;
  }

  // Rho
  const rho = optionType === 'CALL'
    ? strike * timeToMaturity * discountFactor * Nd2 / 100
    : -strike * timeToMaturity * discountFactor * normalCDF(-d2) / 100;

  // Vega (same for calls and puts)
  const vega = spot * dividendFactor * nd1 * sqrtT / 100;

  // Higher-order Greeks
  
  // Vanna: d²V/dS/dσ
  const vanna = -dividendFactor * nd1 * d2 / volatility / 100;

  // Volga (Vomma): d²V/dσ²
  const volga = spot * dividendFactor * nd1 * sqrtT * d1 * d2 / volatility / 10000;

  // Speed: d³V/dS³
  const speed = -dividendFactor * nd1 * (d1 / (spot * volSqrtT) + 1 / (spot * spot * volSqrtT)) / (spot * volSqrtT);

  // Charm: d²V/dS/dt
  let charm: number;
  if (optionType === 'CALL') {
    charm = dividendYield * dividendFactor * Nd1 - 
            dividendFactor * nd1 * (2 * (riskFreeRate - dividendYield) * timeToMaturity - d2 * volSqrtT) / 
            (2 * timeToMaturity * volSqrtT);
  } else {
    charm = -dividendYield * dividendFactor * normalCDF(-d1) - 
            dividendFactor * nd1 * (2 * (riskFreeRate - dividendYield) * timeToMaturity - d2 * volSqrtT) / 
            (2 * timeToMaturity * volSqrtT);
  }
  charm /= 365; // Convert to per-day

  // Color: d³V/dS²/dt
  const color = -dividendFactor * nd1 / (2 * spot * timeToMaturity * volSqrtT) *
                (2 * dividendYield * timeToMaturity + 1 + 
                 (2 * (riskFreeRate - dividendYield) * timeToMaturity - d2 * volSqrtT) * d1 / volSqrtT);
  
  return {
    price,
    delta,
    gamma,
    theta,
    rho,
    vega,
    vanna,
    volga,
    speed,
    charm,
    color: color / 365 // Convert to per-day
  };
}

/**
 * Implied volatility calculation using Newton-Raphson method
 */
export function impliedVolatility(
  marketPrice: number,
  params: Omit<BSParams, 'volatility'>
): number | null {
  const { spot, strike, timeToMaturity, riskFreeRate, dividendYield, optionType } = params;
  
  // Initial guess
  let vol = 0.2;
  const tolerance = 1e-6;
  const maxIterations = 100;

  for (let i = 0; i < maxIterations; i++) {
    const bsParams = { ...params, volatility: vol };
    const result = blackScholes(bsParams);
    
    const priceDiff = result.price - marketPrice;
    
    if (Math.abs(priceDiff) < tolerance) {
      return vol;
    }

    // Newton-Raphson update: vol_new = vol_old - f(vol)/f'(vol)
    // f'(vol) = vega
    if (Math.abs(result.vega) < 1e-10) {
      break; // Avoid division by zero
    }

    vol = vol - priceDiff / (result.vega * 100); // vega is in percentage terms
    
    // Keep volatility positive and reasonable
    vol = Math.max(0.001, Math.min(5.0, vol));
  }

  return null; // Failed to converge
}

/**
 * Black-Scholes put-call parity verification
 */
export function verifyPutCallParity(
  callPrice: number,
  putPrice: number,
  params: Omit<BSParams, 'optionType'>
): { isValid: boolean; difference: number; tolerance: number } {
  const { spot, strike, timeToMaturity, riskFreeRate, dividendYield } = params;
  
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);
  const dividendFactor = Math.exp(-dividendYield * timeToMaturity);
  
  // Put-call parity: C - P = S*e^(-q*T) - K*e^(-r*T)
  const theoreticalDifference = spot * dividendFactor - strike * discountFactor;
  const actualDifference = callPrice - putPrice;
  
  const tolerance = Math.max(0.01, Math.min(callPrice, putPrice) * 0.001);
  const difference = Math.abs(actualDifference - theoreticalDifference);
  
  return {
    isValid: difference <= tolerance,
    difference,
    tolerance
  };
}

/**
 * Digital option pricing (cash-or-nothing, asset-or-nothing)
 */
export function digitalOption(params: BSParams & {
  digitalType: 'CASH_OR_NOTHING' | 'ASSET_OR_NOTHING';
  cashPayoff?: number;
}): BSResult {
  const { spot, strike, timeToMaturity, riskFreeRate, dividendYield, volatility, optionType, digitalType, cashPayoff = 1 } = params;
  
  const d1 = calculateD1(params);
  const d2 = calculateD2(params, d1);
  
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);
  const dividendFactor = Math.exp(-dividendYield * timeToMaturity);
  
  let price: number;
  let delta: number;
  let gamma: number;
  
  if (digitalType === 'CASH_OR_NOTHING') {
    if (optionType === 'CALL') {
      price = cashPayoff * discountFactor * normalCDF(d2);
      delta = cashPayoff * discountFactor * normalPDF(d2) / (spot * volatility * Math.sqrt(timeToMaturity));
    } else {
      price = cashPayoff * discountFactor * normalCDF(-d2);
      delta = -cashPayoff * discountFactor * normalPDF(d2) / (spot * volatility * Math.sqrt(timeToMaturity));
    }
    
    gamma = -delta * (d1 / (spot * volatility * Math.sqrt(timeToMaturity)) + 1 / spot);
  } else {
    // Asset-or-nothing
    if (optionType === 'CALL') {
      price = spot * dividendFactor * normalCDF(d1);
      delta = dividendFactor * normalCDF(d1) + spot * dividendFactor * normalPDF(d1) / (spot * volatility * Math.sqrt(timeToMaturity));
    } else {
      price = spot * dividendFactor * normalCDF(-d1);
      delta = dividendFactor * normalCDF(-d1) - spot * dividendFactor * normalPDF(d1) / (spot * volatility * Math.sqrt(timeToMaturity));
    }
    
    gamma = dividendFactor * normalPDF(d1) * (1 - d1 / (volatility * Math.sqrt(timeToMaturity))) / 
            (spot * volatility * Math.sqrt(timeToMaturity));
  }

  const sqrtT = Math.sqrt(timeToMaturity);
  const nd2 = normalPDF(d2);
  
  // Theta for digital options
  const theta = digitalType === 'CASH_OR_NOTHING'
    ? -cashPayoff * discountFactor * nd2 * (d1 / (2 * timeToMaturity) - (riskFreeRate - dividendYield) / (volatility * sqrtT)) / 365
    : -spot * dividendFactor * normalPDF(d1) * (d2 / (2 * timeToMaturity) + (riskFreeRate - dividendYield) / (volatility * sqrtT)) / 365;

  // Rho for digital options
  const rho = digitalType === 'CASH_OR_NOTHING'
    ? cashPayoff * (-timeToMaturity * discountFactor * normalCDF(optionType === 'CALL' ? d2 : -d2) + 
                    discountFactor * nd2 / (volatility * sqrtT)) / 100
    : spot * dividendFactor * normalPDF(d1) / (volatility * sqrtT) / 100;

  // Vega for digital options
  const vega = digitalType === 'CASH_OR_NOTHING'
    ? -cashPayoff * discountFactor * nd2 * d1 / volatility / 100
    : -spot * dividendFactor * normalPDF(d1) * d2 / volatility / 100;

  // Higher-order Greeks (simplified for digital)
  const vanna = digitalType === 'CASH_OR_NOTHING'
    ? cashPayoff * discountFactor * nd2 * (d1 * d2 - 1) / (spot * volatility * volatility * sqrtT) / 100
    : spot * dividendFactor * normalPDF(d1) * (d1 * d2 + 1) / (spot * volatility * volatility * sqrtT) / 100;

  return {
    price,
    delta,
    gamma,
    theta,
    rho,
    vega,
    vanna,
    volga: 0, // Simplified
    speed: 0, // Simplified
    charm: 0, // Simplified
    color: 0  // Simplified
  };
}

/**
 * Gap option pricing (different strike and trigger levels)
 */
export function gapOption(params: BSParams & {
  triggerLevel: number;
}): BSResult {
  const { spot, strike, triggerLevel, timeToMaturity, riskFreeRate, dividendYield, volatility, optionType } = params;
  
  // Use trigger level for probability calculation, strike for payoff
  const triggerParams = { ...params, strike: triggerLevel };
  const d1_trigger = calculateD1(triggerParams);
  const d2_trigger = calculateD2(triggerParams, d1_trigger);
  
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);
  const dividendFactor = Math.exp(-dividendYield * timeToMaturity);
  
  let price: number;
  let delta: number;
  
  if (optionType === 'CALL') {
    price = (spot * dividendFactor - strike * discountFactor) * normalCDF(d2_trigger);
    delta = dividendFactor * normalCDF(d2_trigger) + 
            (spot * dividendFactor - strike * discountFactor) * normalPDF(d2_trigger) / 
            (spot * volatility * Math.sqrt(timeToMaturity));
  } else {
    price = (strike * discountFactor - spot * dividendFactor) * normalCDF(-d2_trigger);
    delta = -dividendFactor * normalCDF(-d2_trigger) - 
            (spot * dividendFactor - strike * discountFactor) * normalPDF(d2_trigger) / 
            (spot * volatility * Math.sqrt(timeToMaturity));
  }

  // Simplified Greeks for gap option
  const gamma = normalPDF(d2_trigger) * (1 - d1_trigger / (volatility * Math.sqrt(timeToMaturity))) / 
                (spot * volatility * Math.sqrt(timeToMaturity));
  
  const theta = -(spot * dividendFactor - strike * discountFactor) * normalPDF(d2_trigger) * 
                (d1_trigger / (2 * timeToMaturity) - (riskFreeRate - dividendYield) / (volatility * Math.sqrt(timeToMaturity))) / 365;

  const rho = (strike * timeToMaturity * discountFactor * normalCDF(optionType === 'CALL' ? d2_trigger : -d2_trigger) +
               (spot * dividendFactor - strike * discountFactor) * normalPDF(d2_trigger) / 
               (volatility * Math.sqrt(timeToMaturity))) / 100;

  const vega = (spot * dividendFactor - strike * discountFactor) * normalPDF(d2_trigger) * 
               (-d1_trigger / volatility) / 100;

  return {
    price,
    delta,
    gamma,
    theta,
    rho,
    vega,
    vanna: 0, // Simplified
    volga: 0,
    speed: 0,
    charm: 0,
    color: 0
  };
}

/**
 * Exchange option pricing (Margrabe formula)
 */
export function exchangeOption(params: {
  spot1: number;
  spot2: number;
  timeToMaturity: number;
  riskFreeRate: number;
  dividendYield1: number;
  dividendYield2: number;
  volatility1: number;
  volatility2: number;
  correlation: number;
  optionType: 'CALL' | 'PUT';
}): {
  price: number;
  delta1: number;
  delta2: number;
  gamma11: number;
  gamma22: number;
  gamma12: number;
  vega1: number;
  vega2: number;
  theta: number;
  rho: number;
} {
  const {
    spot1,
    spot2,
    timeToMaturity,
    riskFreeRate,
    dividendYield1,
    dividendYield2,
    volatility1,
    volatility2,
    correlation,
    optionType
  } = params;

  // Composite volatility
  const sigma = Math.sqrt(
    volatility1 * volatility1 + 
    volatility2 * volatility2 - 
    2 * correlation * volatility1 * volatility2
  );

  // Margrabe d1 and d2
  const d1 = (Math.log(spot1 / spot2) + 
              (dividendYield2 - dividendYield1 + 0.5 * sigma * sigma) * timeToMaturity) / 
             (sigma * Math.sqrt(timeToMaturity));
  
  const d2 = d1 - sigma * Math.sqrt(timeToMaturity);

  const Nd1 = normalCDF(d1);
  const Nd2 = normalCDF(d2);
  const nd1 = normalPDF(d1);

  const factor1 = Math.exp(-dividendYield1 * timeToMaturity);
  const factor2 = Math.exp(-dividendYield2 * timeToMaturity);

  // Price
  let price: number;
  if (optionType === 'CALL') {
    price = spot1 * factor1 * Nd1 - spot2 * factor2 * Nd2;
  } else {
    price = spot2 * factor2 * normalCDF(-d2) - spot1 * factor1 * normalCDF(-d1);
  }

  // Greeks
  const sqrtT = Math.sqrt(timeToMaturity);
  
  const delta1 = optionType === 'CALL' 
    ? factor1 * Nd1 
    : factor1 * (Nd1 - 1);
  
  const delta2 = optionType === 'CALL'
    ? -factor2 * Nd2
    : factor2 * (1 - Nd2);

  const gamma11 = factor1 * nd1 / (spot1 * sigma * sqrtT);
  const gamma22 = factor2 * nd1 / (spot2 * sigma * sqrtT);
  const gamma12 = -factor1 * nd1 / (sigma * sqrtT) * (1 / spot1 + 1 / spot2);

  const vega1 = spot1 * factor1 * nd1 * sqrtT * 
                (volatility1 - correlation * volatility2) / sigma / 100;
  
  const vega2 = -spot2 * factor2 * nd1 * sqrtT * 
                (volatility2 - correlation * volatility1) / sigma / 100;

  const theta = (dividendYield1 * spot1 * factor1 * Nd1 - 
                 dividendYield2 * spot2 * factor2 * Nd2 -
                 spot1 * factor1 * nd1 * sigma / (2 * sqrtT)) / 365;

  const rho = 0; // Exchange options are typically not sensitive to risk-free rate

  return {
    price,
    delta1,
    delta2,
    gamma11,
    gamma22,
    gamma12,
    vega1,
    vega2,
    theta,
    rho
  };
}

/**
 * Spread option approximation (Kirk's formula)
 */
export function spreadOption(params: {
  spot1: number;
  spot2: number;
  strike: number;
  timeToMaturity: number;
  riskFreeRate: number;
  dividendYield1: number;
  dividendYield2: number;
  volatility1: number;
  volatility2: number;
  correlation: number;
  optionType: 'CALL' | 'PUT';
}): BSResult {
  const {
    spot1,
    spot2,
    strike,
    timeToMaturity,
    riskFreeRate,
    dividendYield1,
    dividendYield2,
    volatility1,
    volatility2,
    correlation
  } = params;

  // Kirk's approximation
  const F1 = spot1 * Math.exp((riskFreeRate - dividendYield1) * timeToMaturity);
  const F2 = spot2 * Math.exp((riskFreeRate - dividendYield2) * timeToMaturity);
  
  const sigma = Math.sqrt(
    volatility1 * volatility1 + 
    (volatility2 * F2 / (F2 + strike)) * (volatility2 * F2 / (F2 + strike)) - 
    2 * correlation * volatility1 * (volatility2 * F2 / (F2 + strike))
  );

  // Transform to equivalent Black-Scholes problem
  const transformedParams: BSParams = {
    spot: F1,
    strike: F2 + strike,
    timeToMaturity,
    riskFreeRate,
    dividendYield: 0, // Already in forward terms
    volatility: sigma,
    optionType: params.optionType
  };

  const result = blackScholes(transformedParams);
  
  // Adjust delta for spread option
  const adjustmentFactor = Math.exp(-riskFreeRate * timeToMaturity);
  
  return {
    ...result,
    price: result.price * adjustmentFactor,
    delta: result.delta * adjustmentFactor * (F1 / spot1),
    gamma: result.gamma * adjustmentFactor * (F1 / spot1) * (F1 / spot1),
    theta: result.theta * adjustmentFactor,
    rho: result.rho * adjustmentFactor,
    vega: result.vega * adjustmentFactor
  };
}

