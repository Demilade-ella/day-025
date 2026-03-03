import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Points, PointMaterial, Stars } from '@react-three/drei';
import { EffectComposer, Bloom, ChromaticAberration } from '@react-three/postprocessing';
import * as THREE from 'three';

const hudStyle = {
  position: 'absolute',
  color: '#00f3ff',
  fontFamily: '"JetBrains Mono", monospace',
  letterSpacing: '2px',
  pointerEvents: 'none',
  textShadow: '0 0 10px rgba(0, 243, 255, 0.5)',
};

function ParticleCore({ count = 3000, triggerShockwave }) {
  const points = useRef();
  const shockwave = useRef(0);

  const particles = useMemo(() => {
    const temp = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const distance = 2.0;
      const theta = THREE.MathUtils.randFloatSpread(360);
      const phi = THREE.MathUtils.randFloatSpread(360);
      temp[i * 3] = distance * Math.sin(theta) * Math.cos(phi);
      temp[i * 3 + 1] = distance * Math.sin(theta) * Math.sin(phi);
      temp[i * 3 + 2] = distance * Math.cos(theta);
    }
    return temp;
  }, [count]);

  useEffect(() => {
    if (triggerShockwave > 0) {
      shockwave.current = 1.0;
    }
  }, [triggerShockwave]);

  useFrame((state) => {
    const { clock, mouse } = state;
    const time = clock.getElapsedTime();

    const geometry = points.current.geometry;
    const pos = geometry.attributes.position.array;

    shockwave.current = THREE.MathUtils.lerp(shockwave.current, 0, 0.1);

    if (shockwave.current > 0.001) shockwave.current = 0;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const currentShock = 1 + (shockwave.current * 3.0);
      const vib = 0.02 + (shockwave.current * 0.15);

      pos[i3] = (particles[i3] * currentShock) + Math.sin(time + i) * vib;
      pos[i3+1] = (particles[i3+1] * currentShock) + Math.cos(time + i) * vib;
      pos[i3+2] = (particles[i3+2] * currentShock) + Math.sin(time * 0.5 + i) * vib;
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeBoundingSphere();
    
    points.current.rotation.x = THREE.MathUtils.lerp(points.current.rotation.x, -mouse.y * 0.3, 0.1);
    points.current.rotation.y = THREE.MathUtils.lerp(points.current.rotation.y, mouse.x * 0.3, 0.1);
  });

  return (
    <Points ref={points} positions={particles} stride={3}>
      <PointMaterial transparent color="#00f3ff" size={0.015} sizeAttenuation depthWrite={false} blending={THREE.AdditiveBlending} />
    </Points>
  );
}

export default function RelicTrivia() {
  const [history, setHistory] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [gameState, setGameState] = useState('menu');
  const [timer, setTimer] = useState(15);
  const [pulseTrigger, setPulseTrigger] = useState(0);
  const [errorMsg, setErrorMsg] = useState(null);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [isCorrect, setIsCorrect] = useState(null);

  const [difficulty, setDifficulty] = useState('medium');
  const [category, setCategory] = useState('9');

  const fetchQuestions = async () => {
    try {
      const res = await fetch(`https://opentdb.com/api.php?amount=10&category=${category}&difficulty=${difficulty}&type=multiple`);
      const data = await res.json();

       if (data && data.results && data.results.length > 0) {
        const formatted = data.results.map(q => ({
          ...q,
          allAnswers: [...q.incorrect_answers, q.correct_answer].sort(() => Math.random() - 0.5)
        }));

        setQuestions(formatted);
        setGameState('playing');
        setErrorMsg(null)
        setCurrentIndex(0);
        setScore(0);
        setTimer(15);
      } else {
        setErrorMsg("SECTOR_EMPTY: No data found for this specific difficulty/category combination.");
      }
    } catch (error) {
      setErrorMsg("CONNECTION_CRITICAL: Neural link failed. Please check your network or wait 5 seconds.");
    }
  };

  const handleAnswer = useCallback((answer) => {
    if (selectedAnswer !== null) return;

    const correct = answer === questions[currentIndex].correct_answer;
    setSelectedAnswer(answer);
    setIsCorrect(correct);

    setHistory(prev => [...prev, {
      question: questions[currentIndex].question,
      isCorrect: correct
    }]);

    if (correct) {
      setScore(s => s + 1);
    }
    
    setPulseTrigger(p => p + 1);

    setTimeout(() => {
      if (currentIndex + 1 < questions.length) {
        setCurrentIndex(prev => prev + 1);
        setTimer(15);
        setSelectedAnswer(null);
        setIsCorrect(null);
      } else {
        setGameState('result');
      }
    }, 1000);
  }, [currentIndex, questions, selectedAnswer]);

    useEffect(() => {
      let interval;
      if (gameState === 'playing' && timer > 0) {
        interval = setInterval(() => setTimer(prev => prev - 1), 1000);
      } else if (timer === 0 && gameState === 'playing') {
        handleAnswer(null);
      }
      return () => clearInterval(interval);
    }, [timer, gameState, handleAnswer]);

  const getRank = (score) => {
    if (score === 10) return { title: "ARCHITECT", color: "#00f3ff" };
    if (score >= 8) return { title: "NEURAL_PROPHET", color: "#00f3ff" };
    if (score >= 5) return { title: "DATA_MINER", color: "#00f3ff" };
    return { title: "SYSTEM_GHOST", color: "#ff0055" };
  };

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#000', overflow: 'hidden' }}>
      <Canvas camera={{ position: [0, 0, 6] }}>
        <Stars radius={100} depth={50} count={5000} factor={4} fade speed={1} />
        <ParticleCore triggerShockwave={pulseTrigger} />
        <EffectComposer>
          <Bloom luminanceThreshold={0.1} intensity={1.5} />
          <ChromaticAberration offset={[0.001, 0.001]} />
        </EffectComposer>
      </Canvas>

      {gameState === 'menu' && (
        <div style={{ ...hudStyle, top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center', pointerEvents: 'all' }}>
          <h1 style={{ fontSize: '2rem' }}>TRIVIA_QUIZ_APP</h1>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
            <select 
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              style={{ background: 'black', color: '#00f3ff', border: '1px solid #00f3ff', padding: '8px', fontFamily: 'monospace' }}
            >
              <option value="easy">EASY_MODE</option>
              <option value="medium">MEDIUM_MODE</option>
              <option value="hard">HARD_CORE</option>
            </select>

            <select 
              onChange={(e) => setCategory(e.target.value)} 
              style={{ background: 'black', color: '#00f3ff', border: '1px solid #00f3ff', padding: '8px', fontFamily: 'monospace' }}
            >
              <option value="9">General Knowledge</option>
              <option value="21">Sports</option>
              <option value="18">Computer Science</option>
              <option value="15">Video Games</option>
            </select>
          </div>
          <button onClick={fetchQuestions} style={{ display: 'block', width: '100%', padding: '10px', background: '#00f3ff', color: 'black', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>
            START_QUIZ
          </button>
        </div>
      )}

      {gameState === 'playing' && questions.length > 0 && (
        <>
          <div style={{
            position: 'absolute',
            top: '0',
            left: '0',
            width: '100%',
            height: '4px',
            background: 'rgba(0, 243, 255, 0.1)',
            overflow: 'hidden'
          }}>
            <div style={{
              width: `${((currentIndex + 1) / questions.length) * 100}%`,
              height: '100%',
              background: '#00f3ff',
              boxShadow: '0 0 15px #00f3ff',
              transition: 'width 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
            }} />
          </div>

          <div style={{ ...hudStyle, top: '40px', left: '40px' }}>
            <div>SCORE: {score}</div>
            <div style={{ color: timer < 5 ? '#ff0055' : '#00f3ff' }}>TIMER: {timer}s</div>
            <div style={{ fontSize: '10px', marginTop: '5px' }}>MODE: {difficulty.toUpperCase()}</div>
          </div>

          <div style={{ ...hudStyle, bottom: '10%', left: '50%', transform: 'translateX(-50%)', width: '80%', textAlign: 'center', pointerEvents: 'all' }}>
            <h2 dangerouslySetInnerHTML={{ __html: questions[currentIndex].question }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginTop: '20px' }}>
              {questions[currentIndex].allAnswers.map((ans, i) => {
                let backgroundColor = 'rgba(0, 243, 255, 0.1)'; 
                let borderColor = '#00f3ff';

                if (selectedAnswer === ans) {
                  backgroundColor = isCorrect ? 'rgba(0, 255, 136, 0.3)' : 'rgba(255, 0, 85, 0.3)';
                  borderColor = isCorrect ? '#00ff88' : '#ff0055';
                } else if (selectedAnswer !== null && ans === questions[currentIndex].correct_answer) {
                  borderColor = '#00ff88';
                }

                return (
                  <button 
                    key={i} 
                    onClick={() => handleAnswer(ans)}
                    disabled={selectedAnswer !== null} 
                    style={{ 
                      background: backgroundColor, 
                      color: borderColor, 
                      border: `1px solid ${borderColor}`, 
                      padding: '15px', 
                      cursor: selectedAnswer !== null ? 'default' : 'pointer', 
                      fontFamily: 'monospace',
                      boxShadow: selectedAnswer === ans ? `0 0 20px ${borderColor}` : 'none',
                      transition: 'all 0.2s ease'
                    }}
                    dangerouslySetInnerHTML={{ __html: ans }}
                  />
                );
              })}
            </div>
          </div>
        </>
      )}

      {gameState === 'result' && (
        <div style={{ ...hudStyle, top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center', pointerEvents: 'all', width: '90%', maxWidth: '600px' }}>
          <h1 style={{ fontSize: '1.2rem', opacity: 0.6 }}>ANALYSIS_COMPLETE</h1>

          <div style={{ 
            fontSize: '2.5rem', 
            fontWeight: 'bold', 
            color: getRank(score).color, 
            textShadow: `0 0 20px ${getRank(score).color}`,
            margin: '20px 0'
          }}>
            {getRank(score).title}
          </div>

          <div style={{ 
            background: 'rgba(0, 10, 20, 0.9)', 
            border: `1px solid ${getRank(score).color}`, 
            borderRadius: '5px',
            maxHeight: '250px', 
            overflowY: 'auto', 
            margin: '20px 0', 
            padding: '20px',
            textAlign: 'left',
            fontSize: '0.9rem',
            backdropFilter: 'blur(10px)',
            boxShadow: `inset 0 0 20px rgba(0, 243, 255, 0.1)`
          }}>
            <h3 style={{ borderBottom: `1px solid ${getRank(score).color}`, paddingBottom: '5px', marginBottom: '10px' }}>NEURAL_DATA_LOG:</h3>
            {history.map((item, idx) => (
              <div key={idx} style={{ marginBottom: '10px', color: item.isCorrect ? '#00ff88' : '#ff4d88', fontWeight: '500', textShadow: 'none' }}>
                <span style={{ opacity: 0.5 }}>[{idx + 1}]</span> 
                <span dangerouslySetInnerHTML={{ __html: ` ${item.question}` }} /> 
                <span style={{ fontWeight: 'bold' }}> {item.isCorrect ? '✔' : '✘'}</span>
              </div>
            ))}
          </div>

          <p>ACCURACY: {(score / questions.length) * 100}%</p>
          <p style={{ fontSize: '12px', marginBottom: '30px', opacity: 0.5 }}>NODES_RECOVERED: {score} / {questions.length}</p>

          <button 
            onClick={() => setGameState('menu')} 
            style={{ 
              padding: '12px 40px', 
              background: 'none', 
              border: `1px solid ${getRank(score).color}`, 
              color: getRank(score).color, 
              cursor: 'pointer', 
              fontFamily: 'monospace',
              transition: 'all 0.3s ease'
            }}
            onMouseEnter={(e) => e.target.style.background = 'rgba(0, 243, 255, 0.1)'}
            onMouseLeave={(e) => e.target.style.background = 'none'}
          >
            REBOOT_APP
          </button>
        </div>
      )}

      {errorMsg && (
        <div style={{
          position: 'absolute',
          top: 0, left: 0, width: '100%', height: '100%',
          backgroundColor: 'rgba(0,0,0,0.85)',
          display: 'flex', justifyContent: 'center', alignItems: 'center',
          zIndex: 100,
          backdropFilter: 'blur(5px)'
        }}>
          <div style={{
            ...hudStyle,
            position: 'relative',
            padding: '40px',
            border: '2px solid #ff0055',
            background: 'rgba(255, 0, 85, 0.05)',
            textAlign: 'center',
            maxWidth: '400px'
          }}>
            <h2 style={{ color: '#ff0055', marginBottom: '20px' }}>⚠️ SYSTEM_FAILURE</h2>
            <p style={{ fontSize: '14px', lineHeight: '1.6', color: '#ff0055' }}>{errorMsg}</p>
            
            <button 
              onClick={() => setErrorMsg(null)}
              style={{
                marginTop: '30px',
                padding: '10px 20px',
                background: '#ff0055',
                color: 'white',
                border: 'none',
                cursor: 'pointer',
                fontFamily: 'monospace',
                fontWeight: 'bold'
              }}
            >
              ACKNOWLEDGE_ERROR
            </button>
          </div>
        </div>
      )}
    </div>
  );
}