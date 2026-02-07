import { useState, useRef, useCallback, useEffect } from "react";

const ANALYSIS_PROMPT = `You are an expert Pokémon card appraiser and PSA grading specialist. Analyze the front and back images of this Pokémon card with extreme precision.

Return your analysis as a JSON object with EXACTLY this structure (no markdown, no backticks, just raw JSON):
{
  "cardName": "Full card name (e.g. Charizard VMAX)",
  "cardNumber": "Card number in set (e.g. 074/073)",
  "setName": "Full set name (e.g. Champion's Path)",
  "setCode": "Set code (e.g. SWSH3.5)",
  "language": "Language of the card",
  "rarity": "Rarity level (e.g. Secret Rare, Ultra Rare, etc.)",
  "year": "Year of release",
  "priceRaw": {
    "low": 15,
    "mid": 25,
    "high": 40,
    "currency": "USD"
  },
  "psaValues": {
    "1": 5,
    "2": 8,
    "3": 12,
    "4": 18,
    "5": 25,
    "6": 35,
    "7": 55,
    "8": 80,
    "9": 150,
    "10": 500
  },
  "defects": [
    {
      "type": "Type of defect (e.g. Whitening, Scratch, Centering Off, Print Line, etc.)",
      "severity": "minor | moderate | major",
      "location": "Where on the card (e.g. top-left corner back, bottom edge front)",
      "description": "Detailed description of the defect",
      "impactOnGrade": "How this affects the PSA grade"
    }
  ],
  "centeringFront": {
    "leftRight": "60/40",
    "topBottom": "55/45"
  },
  "centeringBack": {
    "leftRight": "55/45",
    "topBottom": "50/50"
  },
  "surfaceCondition": "Description of surface quality (scratches, print lines, etc.)",
  "edgesCondition": "Description of edge quality (whitening, nicks, etc.)",
  "cornersCondition": "Description of corner quality (wear, bending, whitening)",
  "estimatedGrade": {
    "grade": 7,
    "confidence": "medium",
    "range": "6-8",
    "reasoning": "Detailed explanation of why this grade was estimated, referencing specific defects"
  }
}

Be very thorough in identifying defects. PSA grades on: Centering, Corners, Edges, Surface. 
For prices, give realistic market estimates based on the card's identity and current market trends.
Provide values in USD. Be honest and precise - if the card has issues, reflect that accurately.`;

// Animated background particles
function ParticleBackground() {
  return (
    <div style={{
      position: "fixed", top: 0, left: 0, width: "100%", height: "100%",
      pointerEvents: "none", zIndex: 0, overflow: "hidden"
    }}>
      {Array.from({ length: 20 }).map((_, i) => (
        <div key={i} style={{
          position: "absolute",
          width: `${Math.random() * 4 + 2}px`,
          height: `${Math.random() * 4 + 2}px`,
          borderRadius: "50%",
          background: `hsl(${45 + Math.random() * 20}, 90%, ${60 + Math.random() * 20}%)`,
          left: `${Math.random() * 100}%`,
          top: `${Math.random() * 100}%`,
          opacity: 0.3,
          animation: `floatParticle ${8 + Math.random() * 12}s ease-in-out infinite`,
          animationDelay: `${Math.random() * -10}s`
        }} />
      ))}
    </div>
  );
}

function SeverityBadge({ severity }) {
  const colors = {
    minor: { bg: "#1a3a1a", border: "#2d6b2d", text: "#6fcf6f" },
    moderate: { bg: "#3a3a1a", border: "#8a7a2d", text: "#cfbf4f" },
    major: { bg: "#3a1a1a", border: "#8a2d2d", text: "#cf4f4f" }
  };
  const c = colors[severity] || colors.minor;
  return (
    <span style={{
      padding: "2px 10px", borderRadius: "20px", fontSize: "11px",
      fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px",
      background: c.bg, border: `1px solid ${c.border}`, color: c.text
    }}>
      {severity}
    </span>
  );
}

function GradeRing({ grade, size = 120 }) {
  const radius = (size - 16) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (grade / 10) * circumference;
  const gradeColor = grade >= 9 ? "#FFD700" : grade >= 7 ? "#6fcf6f" : grade >= 5 ? "#cfbf4f" : "#cf4f4f";

  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={radius} fill="none"
          stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
        <circle cx={size/2} cy={size/2} r={radius} fill="none"
          stroke={gradeColor} strokeWidth="8"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - progress}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 1.5s ease-out" }} />
      </svg>
      <div style={{
        position: "absolute", top: 0, left: 0, width: "100%", height: "100%",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center"
      }}>
        <span style={{ fontSize: size * 0.35, fontWeight: 900, color: gradeColor, lineHeight: 1, fontFamily: "'Oswald', sans-serif" }}>
          {grade}
        </span>
        <span style={{ fontSize: 10, color: "rgba(255,255,255,0.5)", textTransform: "uppercase", letterSpacing: 1 }}>PSA</span>
      </div>
    </div>
  );
}

function ImageDropZone({ label, image, onDrop, side }) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = (file) => {
    if (file && file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (e) => onDrop(e.target.result, file);
      reader.readAsDataURL(e.target.result ? null : file);
      // Actually read the file
      const r2 = new FileReader();
      r2.onload = (ev) => onDrop(ev.target.result, file);
      r2.readAsDataURL(file);
    }
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault(); setDragOver(false);
        handleFile(e.dataTransfer.files[0]);
      }}
      onClick={() => inputRef.current?.click()}
      style={{
        flex: 1, minHeight: 280, borderRadius: 16,
        border: `2px dashed ${dragOver ? "#FFD700" : "rgba(255,215,0,0.25)"}`,
        background: dragOver ? "rgba(255,215,0,0.06)" : "rgba(0,0,0,0.3)",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        cursor: "pointer", transition: "all 0.3s ease", position: "relative", overflow: "hidden",
        backdropFilter: "blur(10px)"
      }}
    >
      <input ref={inputRef} type="file" accept="image/*" style={{ display: "none" }}
        onChange={(e) => handleFile(e.target.files[0])} />
      {image ? (
        <img src={image} alt={label} style={{
          maxWidth: "90%", maxHeight: 260, objectFit: "contain", borderRadius: 8,
          boxShadow: "0 8px 32px rgba(0,0,0,0.4)"
        }} />
      ) : (
        <>
          <div style={{ fontSize: 48, marginBottom: 12, opacity: 0.4 }}>
            {side === "front" ? "🃏" : "🔄"}
          </div>
          <div style={{ color: "rgba(255,255,255,0.6)", fontSize: 14, fontWeight: 600 }}>{label}</div>
          <div style={{ color: "rgba(255,255,255,0.3)", fontSize: 12, marginTop: 4 }}>
            Glisser-déposer ou cliquer
          </div>
        </>
      )}
    </div>
  );
}

function MarginCalculator({ priceRaw, psaValues, estimatedGrade }) {
  const [buyPrice, setBuyPrice] = useState("");
  const [taxRate, setTaxRate] = useState("20");
  const [gradingCost, setGradingCost] = useState("25");
  const [shippingCost, setShippingCost] = useState("15");
  const [selectedGrade, setSelectedGrade] = useState(estimatedGrade?.grade?.toString() || "8");

  useEffect(() => {
    if (estimatedGrade?.grade) setSelectedGrade(estimatedGrade.grade.toString());
  }, [estimatedGrade]);

  const sellPrice = psaValues?.[selectedGrade] || 0;
  const buy = parseFloat(buyPrice) || 0;
  const tax = parseFloat(taxRate) || 0;
  const grading = parseFloat(gradingCost) || 0;
  const shipping = parseFloat(shippingCost) || 0;

  const totalCost = buy + grading + shipping;
  const taxAmount = (sellPrice * tax) / 100;
  const netRevenue = sellPrice - taxAmount;
  const profit = netRevenue - totalCost;
  const marginPct = totalCost > 0 ? ((profit / totalCost) * 100).toFixed(1) : "0";

  const inputStyle = {
    background: "rgba(0,0,0,0.4)", border: "1px solid rgba(255,215,0,0.2)",
    borderRadius: 8, padding: "8px 12px", color: "#fff", fontSize: 14,
    width: "100%", outline: "none", fontFamily: "'Space Mono', monospace"
  };

  const labelStyle = {
    fontSize: 11, color: "rgba(255,255,255,0.5)", textTransform: "uppercase",
    letterSpacing: 1, marginBottom: 4, fontWeight: 600
  };

  return (
    <div style={{
      background: "rgba(0,0,0,0.4)", borderRadius: 16, padding: 24,
      border: "1px solid rgba(255,215,0,0.1)", backdropFilter: "blur(10px)"
    }}>
      <h3 style={{
        margin: "0 0 20px", fontFamily: "'Oswald', sans-serif", fontSize: 18,
        color: "#FFD700", textTransform: "uppercase", letterSpacing: 2
      }}>
        💰 Calculateur de Marge
      </h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div>
          <div style={labelStyle}>Prix d'achat ($)</div>
          <input style={inputStyle} type="number" placeholder="0.00" value={buyPrice}
            onChange={(e) => setBuyPrice(e.target.value)} />
        </div>
        <div>
          <div style={labelStyle}>Taxe (%)</div>
          <input style={inputStyle} type="number" placeholder="20" value={taxRate}
            onChange={(e) => setTaxRate(e.target.value)} />
        </div>
        <div>
          <div style={labelStyle}>Coût grading ($)</div>
          <input style={inputStyle} type="number" placeholder="25" value={gradingCost}
            onChange={(e) => setGradingCost(e.target.value)} />
        </div>
        <div>
          <div style={labelStyle}>Frais envoi ($)</div>
          <input style={inputStyle} type="number" placeholder="15" value={shippingCost}
            onChange={(e) => setShippingCost(e.target.value)} />
        </div>
      </div>

      <div style={{ marginTop: 16 }}>
        <div style={labelStyle}>Grade PSA visé</div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {["1","2","3","4","5","6","7","8","9","10"].map(g => (
            <button key={g} onClick={() => setSelectedGrade(g)} style={{
              padding: "6px 12px", borderRadius: 8, border: "none", cursor: "pointer",
              fontWeight: 700, fontSize: 13, fontFamily: "'Oswald', sans-serif",
              background: selectedGrade === g ? "#FFD700" : "rgba(255,255,255,0.08)",
              color: selectedGrade === g ? "#000" : "rgba(255,255,255,0.5)",
              transition: "all 0.2s"
            }}>
              {g}
            </button>
          ))}
        </div>
      </div>

      <div style={{
        marginTop: 20, padding: 16, borderRadius: 12,
        background: profit >= 0 ? "rgba(50,200,80,0.08)" : "rgba(200,50,50,0.08)",
        border: `1px solid ${profit >= 0 ? "rgba(50,200,80,0.3)" : "rgba(200,50,50,0.3)"}`
      }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 13 }}>
          <div style={{ color: "rgba(255,255,255,0.5)" }}>Valeur PSA {selectedGrade}:</div>
          <div style={{ color: "#fff", textAlign: "right", fontFamily: "'Space Mono', monospace" }}>${sellPrice}</div>
          <div style={{ color: "rgba(255,255,255,0.5)" }}>Coût total:</div>
          <div style={{ color: "#fff", textAlign: "right", fontFamily: "'Space Mono', monospace" }}>${totalCost.toFixed(2)}</div>
          <div style={{ color: "rgba(255,255,255,0.5)" }}>Taxes ({tax}%):</div>
          <div style={{ color: "#cf4f4f", textAlign: "right", fontFamily: "'Space Mono', monospace" }}>-${taxAmount.toFixed(2)}</div>
          <div style={{ height: 1, gridColumn: "1/-1", background: "rgba(255,255,255,0.1)" }} />
          <div style={{ color: "#FFD700", fontWeight: 700, fontSize: 15 }}>Profit net:</div>
          <div style={{
            textAlign: "right", fontWeight: 900, fontSize: 18,
            fontFamily: "'Space Mono', monospace",
            color: profit >= 0 ? "#6fcf6f" : "#cf4f4f"
          }}>
            {profit >= 0 ? "+" : ""}${profit.toFixed(2)}
          </div>
          <div style={{ color: "rgba(255,255,255,0.5)" }}>Marge:</div>
          <div style={{
            textAlign: "right", fontWeight: 700, fontFamily: "'Space Mono', monospace",
            color: profit >= 0 ? "#6fcf6f" : "#cf4f4f"
          }}>
            {marginPct}%
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PokemonCardAnalyzer() {
  const [frontImage, setFrontImage] = useState(null);
  const [backImage, setBackImage] = useState(null);
  const [frontBase64, setFrontBase64] = useState(null);
  const [backBase64, setBackBase64] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadingText, setLoadingText] = useState("");

  const loadingTexts = [
    "Scan de la carte en cours...",
    "Analyse du centrage...",
    "Inspection des coins...",
    "Vérification des bords...",
    "Examen de la surface...",
    "Recherche des défauts...",
    "Estimation du grade PSA...",
    "Calcul des valeurs marché..."
  ];

  useEffect(() => {
    if (!loading) return;
    let i = 0;
    setLoadingText(loadingTexts[0]);
    const interval = setInterval(() => {
      i = (i + 1) % loadingTexts.length;
      setLoadingText(loadingTexts[i]);
    }, 2500);
    return () => clearInterval(interval);
  }, [loading]);

  const handleFront = (dataUrl) => {
    setFrontImage(dataUrl);
    setFrontBase64(dataUrl.split(",")[1]);
  };

  const handleBack = (dataUrl) => {
    setBackImage(dataUrl);
    setBackBase64(dataUrl.split(",")[1]);
  };

  const analyzeCard = async () => {
    if (!frontBase64 || !backBase64) {
      setError("Veuillez déposer les photos avant et arrière de la carte.");
      return;
    }
    setLoading(true);
    setError(null);
    setAnalysis(null);

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 4000,
          messages: [{
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: "image/jpeg", data: frontBase64 } },
              { type: "image", source: { type: "base64", media_type: "image/jpeg", data: backBase64 } },
              { type: "text", text: ANALYSIS_PROMPT }
            ]
          }]
        })
      });

      const data = await response.json();
      const text = data.content?.map(c => c.text || "").join("") || "";
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setAnalysis(parsed);
    } catch (err) {
      console.error(err);
      setError("Erreur lors de l'analyse. Veuillez réessayer. Détail: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setFrontImage(null); setBackImage(null);
    setFrontBase64(null); setBackBase64(null);
    setAnalysis(null); setError(null);
  };

  const sectionStyle = {
    background: "rgba(0,0,0,0.4)", borderRadius: 16, padding: 24,
    border: "1px solid rgba(255,215,0,0.1)", backdropFilter: "blur(10px)"
  };

  const sectionTitle = (icon, text) => (
    <h3 style={{
      margin: "0 0 16px", fontFamily: "'Oswald', sans-serif", fontSize: 18,
      color: "#FFD700", textTransform: "uppercase", letterSpacing: 2
    }}>
      {icon} {text}
    </h3>
  );

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(145deg, #0a0a0f 0%, #12101f 40%, #1a0f0a 100%)",
      color: "#fff", position: "relative", overflow: "hidden"
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700;900&family=Space+Mono:wght@400;700&family=Crimson+Pro:wght@300;400;600&display=swap');
        
        @keyframes floatParticle {
          0%, 100% { transform: translateY(0px) translateX(0px); opacity: 0.2; }
          25% { transform: translateY(-30px) translateX(10px); opacity: 0.5; }
          50% { transform: translateY(-10px) translateX(-15px); opacity: 0.3; }
          75% { transform: translateY(-40px) translateX(5px); opacity: 0.4; }
        }
        
        @keyframes pulse { 0%, 100% { opacity: 0.6; } 50% { opacity: 1; } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes shimmer { 0% { background-position: -200% center; } 100% { background-position: 200% center; } }
        
        * { box-sizing: border-box; }
        input:focus { border-color: rgba(255,215,0,0.5) !important; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,215,0,0.3); border-radius: 3px; }
      `}</style>

      <ParticleBackground />

      <div style={{ position: "relative", zIndex: 1, maxWidth: 900, margin: "0 auto", padding: "32px 20px" }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div style={{ fontSize: 13, color: "rgba(255,215,0,0.6)", letterSpacing: 6, textTransform: "uppercase", marginBottom: 8, fontFamily: "'Space Mono', monospace" }}>
            Pokémon Card
          </div>
          <h1 style={{
            fontFamily: "'Oswald', sans-serif", fontSize: "clamp(36px, 7vw, 64px)",
            fontWeight: 900, margin: 0, lineHeight: 1,
            background: "linear-gradient(135deg, #FFD700, #FFA500, #FFD700)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
            letterSpacing: -1
          }}>
            PSA GRADER
          </h1>
          <p style={{
            fontFamily: "'Crimson Pro', serif", fontSize: 16, color: "rgba(255,255,255,0.4)",
            marginTop: 8, fontStyle: "italic"
          }}>
            Analyse IA • Estimation PSA • Calcul de rentabilité
          </p>
        </div>

        {/* Upload Zone */}
        <div style={{ display: "flex", gap: 16, marginBottom: 24, flexWrap: "wrap" }}>
          <ImageDropZone label="Photo AVANT" image={frontImage} onDrop={handleFront} side="front" />
          <ImageDropZone label="Photo ARRIÈRE" image={backImage} onDrop={handleBack} side="back" />
        </div>

        {/* Action Buttons */}
        <div style={{ display: "flex", gap: 12, marginBottom: 32 }}>
          <button onClick={analyzeCard} disabled={loading || !frontImage || !backImage}
            style={{
              flex: 1, padding: "14px 24px", borderRadius: 12, border: "none",
              fontFamily: "'Oswald', sans-serif", fontSize: 16, fontWeight: 700,
              textTransform: "uppercase", letterSpacing: 2, cursor: "pointer",
              background: loading ? "rgba(255,215,0,0.2)" : (!frontImage || !backImage) ? "rgba(255,255,255,0.05)" : "linear-gradient(135deg, #FFD700, #FFA500)",
              color: loading || !frontImage || !backImage ? "rgba(255,255,255,0.3)" : "#000",
              transition: "all 0.3s ease",
              transform: loading ? "none" : undefined
            }}>
            {loading ? "⏳ Analyse en cours..." : "🔍 Analyser la carte"}
          </button>
          {(frontImage || backImage || analysis) && (
            <button onClick={reset} style={{
              padding: "14px 20px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.15)",
              background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.5)",
              fontFamily: "'Oswald', sans-serif", fontSize: 14, fontWeight: 600,
              cursor: "pointer", textTransform: "uppercase", letterSpacing: 1
            }}>
              ↺ Reset
            </button>
          )}
        </div>

        {/* Loading Animation */}
        {loading && (
          <div style={{ textAlign: "center", padding: 40, animation: "pulse 2s infinite" }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🔬</div>
            <div style={{
              fontFamily: "'Space Mono', monospace", fontSize: 14,
              color: "#FFD700", letterSpacing: 1
            }}>
              {loadingText}
            </div>
            <div style={{
              marginTop: 16, height: 3, width: 200, margin: "16px auto 0",
              borderRadius: 2, overflow: "hidden", background: "rgba(255,215,0,0.1)"
            }}>
              <div style={{
                height: "100%", width: "40%", borderRadius: 2,
                background: "linear-gradient(90deg, transparent, #FFD700, transparent)",
                animation: "shimmer 1.5s infinite linear",
                backgroundSize: "200% 100%"
              }} />
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div style={{
            padding: 16, borderRadius: 12, marginBottom: 24,
            background: "rgba(200,50,50,0.1)", border: "1px solid rgba(200,50,50,0.3)",
            color: "#cf6f6f", fontSize: 14, fontFamily: "'Crimson Pro', serif"
          }}>
            ⚠️ {error}
          </div>
        )}

        {/* Results */}
        {analysis && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20, animation: "slideUp 0.6s ease-out" }}>
            
            {/* Card Identity */}
            <div style={sectionStyle}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 16 }}>
                <div style={{ flex: 1 }}>
                  {sectionTitle("🎴", "Identification")}
                  <h2 style={{
                    fontFamily: "'Oswald', sans-serif", fontSize: 28, fontWeight: 900,
                    margin: "0 0 4px", color: "#fff"
                  }}>
                    {analysis.cardName}
                  </h2>
                  <div style={{
                    fontFamily: "'Space Mono', monospace", fontSize: 14,
                    color: "#FFD700", marginBottom: 12
                  }}>
                    #{analysis.cardNumber}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 16px", fontSize: 14 }}>
                    <span style={{ color: "rgba(255,255,255,0.4)" }}>Extension:</span>
                    <span style={{ color: "#fff" }}>{analysis.setName} ({analysis.setCode})</span>
                    <span style={{ color: "rgba(255,255,255,0.4)" }}>Rareté:</span>
                    <span style={{ color: "#FFD700" }}>{analysis.rarity}</span>
                    <span style={{ color: "rgba(255,255,255,0.4)" }}>Année:</span>
                    <span style={{ color: "#fff" }}>{analysis.year}</span>
                    <span style={{ color: "rgba(255,255,255,0.4)" }}>Langue:</span>
                    <span style={{ color: "#fff" }}>{analysis.language}</span>
                  </div>
                </div>
                <GradeRing grade={analysis.estimatedGrade?.grade || 0} size={130} />
              </div>
            </div>

            {/* PSA Grade Estimation */}
            <div style={sectionStyle}>
              {sectionTitle("📊", "Estimation PSA")}
              <div style={{
                display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap",
                padding: 16, borderRadius: 12,
                background: "rgba(255,215,0,0.04)", border: "1px solid rgba(255,215,0,0.1)"
              }}>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontFamily: "'Oswald', sans-serif", fontSize: 48, fontWeight: 900, color: "#FFD700" }}>
                    {analysis.estimatedGrade?.grade}
                  </div>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: 1 }}>
                    Estimation
                  </div>
                </div>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginBottom: 4 }}>
                    Fourchette: <strong style={{ color: "#FFD700" }}>{analysis.estimatedGrade?.range}</strong>
                    &nbsp;• Confiance: <strong style={{ color: "#FFD700" }}>{analysis.estimatedGrade?.confidence}</strong>
                  </div>
                  <p style={{
                    fontSize: 14, color: "rgba(255,255,255,0.7)", margin: "8px 0 0",
                    fontFamily: "'Crimson Pro', serif", lineHeight: 1.6
                  }}>
                    {analysis.estimatedGrade?.reasoning}
                  </p>
                </div>
              </div>

              {/* Sub-grades */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginTop: 16 }}>
                {[
                  { label: "Centrage Avant", value: `${analysis.centeringFront?.leftRight} / ${analysis.centeringFront?.topBottom}` },
                  { label: "Centrage Arrière", value: `${analysis.centeringBack?.leftRight} / ${analysis.centeringBack?.topBottom}` },
                  { label: "Coins", value: analysis.cornersCondition },
                  { label: "Bords", value: analysis.edgesCondition },
                  { label: "Surface", value: analysis.surfaceCondition }
                ].map((item, i) => (
                  <div key={i} style={{
                    padding: 12, borderRadius: 10, background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.06)"
                  }}>
                    <div style={{ fontSize: 10, color: "rgba(255,215,0,0.7)", textTransform: "uppercase", letterSpacing: 1, marginBottom: 4, fontWeight: 700 }}>
                      {item.label}
                    </div>
                    <div style={{ fontSize: 13, color: "rgba(255,255,255,0.8)", lineHeight: 1.4 }}>
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Defects */}
            <div style={sectionStyle}>
              {sectionTitle("🔎", "Défauts détectés")}
              {analysis.defects?.length === 0 ? (
                <div style={{ color: "#6fcf6f", fontSize: 14, fontFamily: "'Crimson Pro', serif" }}>
                  ✨ Aucun défaut majeur détecté — excellent état !
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {analysis.defects?.map((d, i) => (
                    <div key={i} style={{
                      padding: 14, borderRadius: 12,
                      background: "rgba(255,255,255,0.02)",
                      border: "1px solid rgba(255,255,255,0.06)",
                      animation: `slideUp 0.4s ease-out ${i * 0.1}s both`
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                        <span style={{ fontFamily: "'Oswald', sans-serif", fontSize: 15, fontWeight: 600, color: "#fff" }}>
                          {d.type}
                        </span>
                        <SeverityBadge severity={d.severity} />
                      </div>
                      <div style={{ fontSize: 12, color: "rgba(255,215,0,0.6)", marginBottom: 4 }}>
                        📍 {d.location}
                      </div>
                      <p style={{ fontSize: 13, color: "rgba(255,255,255,0.6)", margin: "4px 0 0", fontFamily: "'Crimson Pro', serif", lineHeight: 1.5 }}>
                        {d.description}
                      </p>
                      <p style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", margin: "4px 0 0", fontStyle: "italic" }}>
                        Impact: {d.impactOnGrade}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Prices */}
            <div style={sectionStyle}>
              {sectionTitle("💎", "Valeurs marché")}
              
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>
                  Prix non gradé (raw)
                </div>
                <div style={{ display: "flex", gap: 12 }}>
                  {[
                    { label: "Bas", value: analysis.priceRaw?.low, color: "#cf6f6f" },
                    { label: "Moyen", value: analysis.priceRaw?.mid, color: "#FFD700" },
                    { label: "Haut", value: analysis.priceRaw?.high, color: "#6fcf6f" }
                  ].map((p, i) => (
                    <div key={i} style={{
                      flex: 1, textAlign: "center", padding: 12, borderRadius: 10,
                      background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)"
                    }}>
                      <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 }}>
                        {p.label}
                      </div>
                      <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 20, fontWeight: 700, color: p.color }}>
                        ${p.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>
                  Valeurs PSA par grade
                </div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  {Object.entries(analysis.psaValues || {}).map(([grade, value]) => {
                    const isEstimated = grade === analysis.estimatedGrade?.grade?.toString();
                    return (
                      <div key={grade} style={{
                        flex: "1 1 auto", minWidth: 70, textAlign: "center",
                        padding: "10px 6px", borderRadius: 10,
                        background: isEstimated ? "rgba(255,215,0,0.1)" : "rgba(255,255,255,0.02)",
                        border: `1px solid ${isEstimated ? "rgba(255,215,0,0.4)" : "rgba(255,255,255,0.05)"}`,
                        transition: "all 0.3s"
                      }}>
                        <div style={{
                          fontSize: 11, fontWeight: 700, marginBottom: 2,
                          color: isEstimated ? "#FFD700" : "rgba(255,255,255,0.4)",
                          fontFamily: "'Oswald', sans-serif"
                        }}>
                          PSA {grade}
                        </div>
                        <div style={{
                          fontFamily: "'Space Mono', monospace", fontSize: 14,
                          fontWeight: 700, color: isEstimated ? "#FFD700" : "rgba(255,255,255,0.7)"
                        }}>
                          ${value}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Margin Calculator */}
            <MarginCalculator
              priceRaw={analysis.priceRaw}
              psaValues={analysis.psaValues}
              estimatedGrade={analysis.estimatedGrade}
            />

            {/* Disclaimer */}
            <div style={{
              padding: 16, borderRadius: 12, background: "rgba(255,255,255,0.02)",
              border: "1px solid rgba(255,255,255,0.05)", textAlign: "center"
            }}>
              <p style={{
                fontSize: 12, color: "rgba(255,255,255,0.3)", margin: 0,
                fontFamily: "'Crimson Pro', serif", lineHeight: 1.6
              }}>
                ⚠️ Cette analyse est une estimation IA basée sur les photos fournies. Les résultats réels PSA peuvent varier.
                Les prix sont indicatifs et basés sur les tendances du marché. Consultez des sources comme TCGPlayer, eBay sold listings, et PSA cert verification pour des données actualisées.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}