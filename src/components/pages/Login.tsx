import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useVoice } from '../../contexts/VoiceContext'; // <-- 1. IMPORTAMOS A VOZ
import './Login.css';

const Login: React.FC = () => {
  // --- 2. PUXAMOS A VOZ E A MEMÓRIA DO CONTEXTO ---
  const { speak, lastTranscript } = useVoice();

  // Estados do Login (Seus originais)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRecovering, setIsRecovering] = useState(false);
  
  // Estados do Modal de Nova Senha (Seus originais)
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const navigate = useNavigate();

 useEffect(() => {
    if (!lastTranscript) return;

    // 1. FILTRO DE CORREÇÃO FONÉTICA (O Dicionário Aprimorado)
    let falaCorrigida = lastTranscript
        .replace(/g mail/gi, 'gmail')
        .replace(/de mail/gi, 'gmail')
        .replace(/hot mail/gi, 'hotmail')
        .replace(/out look/gi, 'outlook')
        .replace(/a roba/gi, 'arroba')
        .replace(/vírgula/gi, '.')
        .replace(/tracinho/gi, '-')
        .replace(/underline/gi, '_')
        .replace(/\baluno\b/gi, 'alunos') // Plural específico
        .replace(/\bjota\b/gi, 'j')       // Letras soltas
        .replace(/\baga\b/gi, 'h')  
        .replace(/\beme\b/gi, 'm')
        .replace(/\bene\b/gi, 'n')
        .replace(/\bele\b/gi, 'l')
        .replace(/\beffe\b/gi, 'f')
        .replace(/\befe\b/gi, 'f');

    // 2. Preparamos o texto
    let textoComando = falaCorrigida.toLowerCase().replace(/[!?]/g, "").trim();
    let textoOriginal = falaCorrigida.replace(/[!?]/g, "").trim();

    console.log("O que o computador vai processar (Corrigido):", textoComando);

    // COMANDOS GERAIS
    if (textoComando.includes('recuperar senha') || textoComando.includes('esqueci a senha')) {
        setIsRecovering(true);
        speak('Modo de recuperação de senha ativado. Diga "Email" seguido do seu email.');
        return;
    }

    if (textoComando === 'voltar para login' || (isRecovering && textoComando === 'cancelar')) {
        setIsRecovering(false);
        speak('Voltando para o login. Diga "Email" seguido do seu email.');
        return;
    }

    // PREENCHENDO EMAIL
    if (textoComando.includes('email') || textoComando.includes('e-mail')) {
      let emailDitado = textoComando.replace('o meu email é', '')
                                    .replace('meu e-mail é', '')
                                    .replace('o meu e-mail é', '')
                                    .replace('minha conta de email', '')
                                    .replace('email', '')
                                    .replace('e-mail', '')
                                    .replace('é', '')
                                    .trim();
                             
      emailDitado = emailDitado.replace(/arroba/g, '@')
                               .replace(/ponto/g, '.')
                               .replace(/ /g, '')
                               .replace(/\.$/, ''); 
                               
      setEmail(emailDitado);
      speak(`Email preenchido. Se estiver no login, diga "Senha" e a sua senha.`);
    }

    // PREENCHENDO SENHA
    else if (textoComando.includes('senha') && !showChangePasswordModal) {
      let senhaDitada = textoOriginal.replace(/a minha senha é/i, '')
                                     .replace(/minha senha é/i, '')
                                     .replace(/senha/i, '')
                                     .replace(/é/i, '')
                                     .trim();
                             
      senhaDitada = senhaDitada.replace(/ponto/gi, '.')
                               .replace(/ /g, '')
                               .replace(/\.$/, '')
                               .normalize("NFD").replace(/[\u0300-\u036f]/g, ""); 
      
      setPassword(senhaDitada);
      speak('Senha preenchida. Diga "Entrar" para acessar o sistema.');
    }

    // AÇÃO: ENTRAR / LOGAR
    else if (textoComando.includes('entrar') || textoComando.includes('logar')) {
        if (isRecovering) {
            handleRecoverVoiceAction(); 
        } else {
            handleLoginVoiceAction();
        }
    }

    // COMANDOS PARA O MODAL DE TROCA DE SENHA
    if (showChangePasswordModal) {
        if (textoComando.includes('nova senha')) {
            let novaSenhaDitada = textoOriginal.replace(/nova senha/i, '').trim().replace(/ /g, '').replace(/\.$/, '');
            setNewPassword(novaSenhaDitada);
            speak('Nova senha preenchida. Diga "Confirmar senha" e repita a senha.');
        } 
        else if (textoComando.includes('confirmar senha')) {
            let confirmDitada = textoOriginal.replace(/confirmar senha/i, '').trim().replace(/ /g, '').replace(/\.$/, '');
            setConfirmPassword(confirmDitada);
            speak('Confirmação preenchida. Diga "Salvar" para atualizar e entrar.');
        }
        else if (textoComando.includes('salvar') || textoComando.includes('atualizar senha')) {
            handleChangePassword();
        }
    }

  }, [lastTranscript, showChangePasswordModal, isRecovering]);

  // --- FUNÇÕES DE AÇÃO ADAPTADAS PARA VOZ ---
  // Criamos essas pequenas funções para poder chamar a sua lógica original sem precisar do (e: React.FormEvent)

  const handleLoginVoiceAction = async () => {
    if (!email || !password) {
        speak('Preencha o e-mail e a senha primeiro.'); return;
    }
    speak('Conectando...');
    try {
      const response = await fetch('http://localhost:3000/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();

      if (response.ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('userName', data.name);
        localStorage.setItem('userId', data.id);
        localStorage.setItem('userEmail', data.email);
        localStorage.setItem('userRA', data.ra);

        if (data.isTempPassword === 1) {
            speak('Atenção. Você está usando uma senha temporária. Diga "Nova Senha" para definir uma definitiva.');
            setShowChangePasswordModal(true);
        } else {
            speak(`Bem-vindo, ${data.name}! Indo para a página inicial.`);
            navigate('/');
        }
      } else {
        speak(`Erro ao entrar: ${data.error}`);
      }
    } catch (error) { speak('Erro de conexão com o servidor.'); }
  };

  const handleRecoverVoiceAction = async () => {
      if (!email) { speak('Diga seu email primeiro.'); return; }
      speak('Enviando email de recuperação...');
      try {
          const res = await fetch('http://localhost:3000/api/reset-password', {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({ email })
          });
          const d = await res.json();
          if(res.ok) { 
              speak(`Sucesso. ${d.message}. Voltando ao login.`); 
              setIsRecovering(false); 
          } else {
              speak(`Erro: ${d.error}`);
          }
      } catch (e) { speak("Erro de conexão ao recuperar."); }
  };

  // --- 1. FUNÇÃO DE LOGIN ORIGINAL (Para cliques de mouse) ---
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    handleLoginVoiceAction();
  };

  // --- 2. FUNÇÃO DE TROCAR SENHA ORIGINAL (NO MODAL) ---
  const handleChangePassword = async () => {
      if (newPassword !== confirmPassword) {
          speak("As senhas não coincidem. Diga a nova senha novamente.");
          return alert("As senhas não coincidem.");
      }
      if (newPassword.length < 6) {
          speak("A senha deve ter no mínimo 6 caracteres.");
          return alert("A senha deve ter no mínimo 6 caracteres.");
      }

      speak('Salvando nova senha...');
      const userId = localStorage.getItem('userId');

      try {
          const res = await fetch('http://localhost:3000/api/change-password', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ userId, currentPassword: password, newPassword })
          });
          
          if (res.ok) {
              speak("Senha atualizada com sucesso! Bem-vindo.");
              alert("✅ Senha atualizada com sucesso! Entrando...");
              setShowChangePasswordModal(false);
              navigate('/'); 
          } else {
              speak("Erro ao atualizar a senha no servidor.");
              alert("Erro ao atualizar senha.");
          }
      } catch (error) { 
          speak("Erro de conexão com o banco de dados.");
          alert("Erro de conexão."); 
      }
  };

  // --- 3. RECUPERAR SENHA ORIGINAL (Para cliques) ---
  const handleRecover = (e: React.FormEvent) => {
      e.preventDefault();
      handleRecoverVoiceAction();
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-image-panel"></div>
        <div className="login-content">
          
          {/* AVISO DE ACESSIBILIDADE OCULTO */}
          <span className="sr-only" style={{position: 'absolute', width: '1px', height: '1px', padding: 0, margin: '-1px', overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap', border: 0}}>
            Página de autenticação. Use Control e Espaço para ditar comandos. Diga "Email", "Senha" ou "Esqueci a senha".
          </span>

          {!isRecovering ? (
            <>
                <h1 className="login-title">Log in</h1>
                <form className="login-form" onSubmit={handleLogin}>
                    <div className="login-field"><label>E-mail</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></div>
                    <div className="login-field"><label>Senha</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} required />
                        <div className="forgot-password-container">
                            <button type="button" className="forgot-password-link" onClick={() => { setIsRecovering(true); speak('Modo de recuperação. Diga seu email.'); }}>
                                Esqueceu a senha?
                            </button>
                        </div>
                    </div>
                    <button type="submit" className="login-button">Entrar</button>
                    <p className="signup-text">Não tem cadastro? <Link to="/cadastro" className="signup-link">Cadastre-se</Link></p>
                </form>
            </>
          ) : (
            <>
                <h1 className="login-title">Recuperar</h1>
                <p>Informe seu e-mail para receber uma senha temporária.</p>
                <form className="login-form" onSubmit={handleRecover}>
                    <div className="login-field"><label>E-mail</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></div>
                    <button type="submit" className="login-button">Enviar</button>
                    <button type="button" className="back-to-login-btn" onClick={() => { setIsRecovering(false); speak('Voltou ao login.'); }}>Voltar</button>
                </form>
            </>
          )}
        </div>
      </div>

      {/* --- O MODAL DE TROCA DE SENHA --- */}
      {showChangePasswordModal && (
        <div className="modal-overlay">
            <div className="modal-content change-pass-modal">
                <h2 style={{color: '#d32f2f', marginTop: 0}}>⚠️ Troca Obrigatória</h2>
                <p>Você acessou com uma senha temporária. Defina sua nova senha abaixo:</p>
                
                <div className="login-field" style={{marginBottom: '15px'}}>
                    <label>Nova Senha</label>
                    <input 
                        type="password" 
                        value={newPassword} 
                        onChange={e => setNewPassword(e.target.value)} 
                        placeholder="Mínimo 6 caracteres"
                    />
                </div>
                <div className="login-field" style={{marginBottom: '20px'}}>
                    <label>Confirmar Nova Senha</label>
                    <input 
                        type="password" 
                        value={confirmPassword} 
                        onChange={e => setConfirmPassword(e.target.value)} 
                        placeholder="Digite novamente"
                    />
                </div>

                <button onClick={handleChangePassword} className="login-button" style={{width: '100%', background: '#28a745'}}>
                    Salvar e Acessar
                </button>
            </div>
        </div>
      )}
    </div>
  );
};

export default Login;