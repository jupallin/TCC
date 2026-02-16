import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

interface VoiceContextData {
  speak: (text: string) => void;
  startGlobalListening: () => void;
  isListeningGlobal: boolean;
  lastTranscript: string; // Memória de curto prazo da IA
}

const VoiceContext = createContext<VoiceContextData>({} as VoiceContextData);

interface VoiceProviderProps {
    children: ReactNode;
}

export const VoiceProvider: React.FC<VoiceProviderProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation(); 
  const [isListeningGlobal, setIsListeningGlobal] = useState(false);
  const [lastTranscript, setLastTranscript] = useState('');

  const speak = (text: string) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel(); 
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'pt-BR';
    utterance.rate = 1.1; 
    window.speechSynthesis.speak(utterance);
  };

  // --- LÓGICA DE COMANDOS GLOBAIS (Funciona em qualquer tela) ---
 // --- LÓGICA DE COMANDOS GLOBAIS (Funciona em qualquer tela) ---
  const processGlobalCommand = (transcript: string) => {
    // Normaliza o texto removendo acentos e deixando minúsculo
    const text = transcript.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    
    // 1. HOME / PÁGINA INICIAL
    if (text.includes('pagina inicial') || text.includes('home') || text.includes('inicio')) {
      speak('Indo para a página inicial.');
      navigate('/');
    } 
    // 2. EQUIPAMENTOS
    else if (text.includes('equipamento')) {
      speak('Abrindo a página de equipamentos.');
      navigate('/equipamentos');
    } 
    // 3. DOCUMENTAÇÃO
    else if (text.includes('documentacao') || text.includes('manual') || text.includes('manuais')) {
      speak('Abrindo a documentação.');
      navigate('/documentacao');
    } 
    // 4. ASSISTENTE IA
    else if (text.includes('assistente') || text.includes('ia') || text.includes('inteligencia')) {
      speak('Iniciando o assistente virtual.');
      navigate('/assistente');
    } 
    // 5. LOGIN (Agora basta dizer "login" ou "entrar")
    else if (text.includes('login') || text.includes('entrar')) {
      speak('Página de login aberta.');
      navigate('/login');
    } 
    // 6. AGENDAMENTO
    else if (text.includes('agendar') || text.includes('agendamento')) {
      speak('Abrindo a página de agendamento.');
      navigate('/agendamento');
    }
    // 7. FALE CONOSCO / CONTATO
    else if (text.includes('fale conosco') || text.includes('contato')) {
      speak('Abrindo a página de contato.');
      navigate('/contato');
    }
    // 8. PERFIL / MINHA CONTA (Novo comando adicionado!)
    else if (text.includes('perfil') || text.includes('minha conta')) {
      speak('Abrindo o seu perfil.');
      navigate('/perfil');
    }
    // 9. LOGOUT / SAIR
    else if (text.includes('sair') || text.includes('logout') || text.includes('deslogar') || text.includes('desfazer login')) {
      speak('Fazendo logout e saindo do sistema.');
      localStorage.clear();
      navigate('/login');
    }else {
      console.log("A IA ouviu, mas não encontrou um comando correspondente para essa frase.");
    }
  };

  const startGlobalListening = () => {
    if (!('webkitSpeechRecognition' in window)) {
      speak('Seu navegador não suporta reconhecimento de voz.');
      return;
    }
    const recognition = new (window as any).webkitSpeechRecognition();
    recognition.lang = 'pt-BR';
    recognition.continuous = false;
    
    recognition.onstart = () => {
      setIsListeningGlobal(true);
      speak('Ouvindo...'); 
    };
    
    recognition.onend = () => setIsListeningGlobal(false);
    
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      console.log("Voz captada globalmente:", transcript);
      
      setLastTranscript(transcript); 
      processGlobalCommand(transcript); // Chama a verificação global
    };

    recognition.start();
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.code === 'Space') {
        event.preventDefault();
        startGlobalListening();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <VoiceContext.Provider value={{ speak, startGlobalListening, isListeningGlobal, lastTranscript }}>
      <button style={{ position: 'absolute', left: '-9999px' }} autoFocus>Acessibilidade ativada</button>
      {children}
    </VoiceContext.Provider>
  );
};

export const useVoice = () => useContext(VoiceContext);