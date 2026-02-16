import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useVoice } from '../../contexts/VoiceContext'; 
import './Agendamento.css';

const equipmentList = [
  "Impressora 3D Finder 01", "Impressora 3D Finder 02", "Cortadora a Laser", 
  "Prototipadora", "Bambu Lab A1", "X1 Carbon Combo", "Estação de Solda", 
  "Furadeira de Bancada", "Serra Tico-Tico", "Máquina de Costura", 
  "Plotter de Recorte", "Parafusadeira", "Lixadeira Portátil", "Scanner 3D"
];

const generateTimeSlots = () => {
    const slots = [];
    let h = 8, m = 0;
    while (h < 22 || (h === 22 && m === 0)) {
        const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        slots.push(timeStr);
        m += 5;
        if (m === 60) { m = 0; h++; }
    }
    return slots;
};

const allSlots = generateTimeSlots();

const Agendamento: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    
    const { speak, lastTranscript } = useVoice();

    // A nossa "Gaveta de Memória" inquebrável para o ID do cancelamento
    const pendingCancelIdRef = useRef<number | null>(null); 
    
    const [equipment, setEquipment] = useState('');
    const [date, setDate] = useState('');
    const [startTime, setStartTime] = useState('');
    const [endTime, setEndTime] = useState('');
    const [myAppointments, setMyAppointments] = useState<any[]>([]);
    
    const today = new Date().toISOString().split('T')[0];

    useEffect(() => {
        const userId = localStorage.getItem('userId');
        if (userId) fetchAgendamentos(userId);
        if (location.state?.preSelectedEquipment) {
            setEquipment(location.state.preSelectedEquipment);
        }
    }, [location]);

    const fetchAgendamentos = async (userId: string) => {
        try {
            const res = await fetch(`http://localhost:3000/api/appointments/${userId}`);
            const data = await res.json();
            
            const agora = new Date();
            const agendamentosFiltrados = data.filter((appt: any) => {
                const dataAppt = new Date(appt.date + 'T' + appt.startTime);
                return appt.status !== 'Cancelado' && dataAppt >= agora;
            });
            setMyAppointments(agendamentosFiltrados);
        } catch (error) { 
            console.error("Erro ao buscar agendamentos:", error); 
        }
    };

    const getDuration = () => {
        if (!startTime || !endTime) return "";
        const [h1, m1] = startTime.split(':').map(Number);
        const [h2, m2] = endTime.split(':').map(Number);
        const diffMinutes = (h2 * 60 + m2) - (h1 * 60 + m1);
        if (diffMinutes <= 0) return "";
        const hours = Math.floor(diffMinutes / 60);
        const mins = diffMinutes % 60;
        return `${hours > 0 ? `${hours}h ` : ''}${mins > 0 ? `${mins}min` : ''}`;
    };

    // --- ROBÔ DE CANCELAMENTO ---
    const handleCancelVoiceAction = async (id: number) => {
        try {
            console.log("Iniciando cancelamento real no banco de dados para o ID:", id);
            const res = await fetch(`http://localhost:3000/api/appointments/${id}/cancel`, { 
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' }
            });
            if (res.ok) {
                speak("Agendamento cancelado com sucesso.");
                const userId = localStorage.getItem('userId');
                if(userId) fetchAgendamentos(userId); // Recarrega a lista
                pendingCancelIdRef.current = null; // Limpa a gaveta após o sucesso
            } else {
                speak("Erro ao cancelar no servidor.");
            }
        } catch (error) {
            speak("Erro de conexão ao tentar cancelar.");
        }
    };

    // --- LÓGICA MÁGICA DE PREENCHIMENTO POR VOZ ---
    useEffect(() => {
        if (!lastTranscript) return;

        // 1. FILTRO FONÉTICO MELHORADO: Tira acentos e traduz números por extenso
        let falaCorrigida = lastTranscript.toLowerCase()
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // Limpa acentos (VITAL!)
            .replace(/[!?.]/g, "") // Limpa pontuação
            .replace(/\bum\b/g, "1")   // Traduz "um" para "1"
            .replace(/\bdois\b/g, "2") // Traduz "dois" para "2"
            .replace(/\btres\b/g, "3") // Traduz "tres" para "3"
            .replace(/impressora tres d/g, "impressora 3d")
            .replace(/bambu labi/g, "bambu lab")
            .replace(/meia/g, "30") 
            .trim();

        console.log("Comando reconhecido pela IA:", falaCorrigida);

        // --- PREENCHER EQUIPAMENTO ---
        if (falaCorrigida.includes('equipamento') || falaCorrigida.includes('maquina')) {
            const equipFalado = falaCorrigida.replace(/equipamento/g, '').replace(/maquina/g, '').replace(/e o/g, '').replace(/e a/g, '').trim();
            const equipEncontrado = equipmentList.find(e => 
                e.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(equipFalado)
            );
            
            if (equipEncontrado) {
                setEquipment(equipEncontrado);
                speak(`Equipamento ${equipEncontrado} selecionado. Diga a Data.`);
            }
        }

        // --- PREENCHER DATA ---
        else if (falaCorrigida.includes('data')) {
            const meses: {[key: string]: string} = {
                'janeiro': '01', 'fevereiro': '02', 'marco': '03', 'abril': '04',
                'maio': '05', 'junho': '06', 'julho': '07', 'agosto': '08', 'setembro': '09',
                'outubro': '10', 'novembro': '11', 'dezembro': '12'
            };

            let dataLimpa = falaCorrigida.replace('data', '').trim();
            const regexData = /(\d{1,2})\s+(?:de|do|mes|mes)\s+([a-z]+|\d{1,2})/;
            const match = dataLimpa.match(regexData);

            if (match) {
                const dia = match[1].padStart(2, '0');
                let mesStr = match[2];
                let mes = meses[mesStr] || mesStr.padStart(2, '0'); 
                const anoAtual = new Date().getFullYear();
                setDate(`${anoAtual}-${mes}-${dia}`);
                speak(`Data preenchida. Diga o horário de Início.`);
            }
        }

        // --- PREENCHER HORA DE INÍCIO E TÉRMINO ---
        else if (falaCorrigida.includes('inicio') || falaCorrigida.includes('comeco')) {
            const numeros = falaCorrigida.replace(/inicio|comeco/g, '').match(/\d+/g);
            if (numeros && numeros.length >= 1) {
                const horaFinal = `${numeros[0].padStart(2, '0')}:${(numeros[1] ? numeros[1] : '00').padStart(2, '0')}`;
                setStartTime(horaFinal);
                setEndTime('');
                speak(`Início às ${horaFinal}. Diga o Término.`);
            }
        }
        else if (falaCorrigida.includes('termino') || falaCorrigida.includes('fim')) {
            const numeros = falaCorrigida.replace(/termino|fim/g, '').match(/\d+/g);
            if (numeros && numeros.length >= 1) {
                const horaFinal = `${numeros[0].padStart(2, '0')}:${(numeros[1] ? numeros[1] : '00').padStart(2, '0')}`;
                setEndTime(horaFinal);
                speak(`Término às ${horaFinal}. Diga Confirmar reserva.`);
            }
        }

        // --- CONFIRMAR RESERVA ---
        else if (falaCorrigida.includes('confirmar reserva') || falaCorrigida.includes('confirmar agendamento') || falaCorrigida.includes('salvar')) {
            handleScheduleVoiceAction();
        }

        // ==========================================
        //  SISTEMA DE CANCELAMENTO POR VOZ
        // ==========================================

        // PASSO 1: Listar
        else if (falaCorrigida.includes('quais sao meus agendamentos') || falaCorrigida.includes('listar agendamentos')) {
            if (myAppointments.length === 0) {
                speak("Você não possui agendamentos ativos.");
            } else {
                let listaVoz = `Você tem ${myAppointments.length} agendamentos. `;
                myAppointments.forEach((appt, index) => {
                    listaVoz += `Número ${index + 1}: ${appt.equipment}. `;
                });
                listaVoz += "Para cancelar, diga 'Cancelar número' seguido do valor.";
                speak(listaVoz);
            }
        }

        // PASSO 2: Selecionar e Guardar o ID na "Gaveta"
        else if (falaCorrigida.includes('cancelar numero') || falaCorrigida.includes('apagar numero')) {
            const numeros = falaCorrigida.match(/\d+/g); // Procura dígitos (1, 2, 3...)
            if (numeros) {
                const indice = parseInt(numeros[0]) - 1;
                if (myAppointments[indice]) {
                    const appt = myAppointments[indice];
                    pendingCancelIdRef.current = appt.id; // GUARDA AQUI!
                    console.log("Passo 2 OK! ID guardado na memória:", appt.id);
                    speak(`Agendamento de ${appt.equipment} selecionado. Diga "Confirmar cancelamento" para apagar.`);
                } else {
                    speak("Esse número não está na sua lista.");
                }
            } else {
                speak("Não entendi o número. Diga, por exemplo, 'Cancelar número 1'.");
            }
        }

        // PASSO 3: Confirmação Final e Execução
        else if (falaCorrigida.includes('confirmar cancelamento') || falaCorrigida.includes('pode cancelar') || falaCorrigida.includes('sim cancelar') || falaCorrigida.includes('confirmar')) {
            console.log("Passo 3 acionado! O ID na memória é:", pendingCancelIdRef.current);
            
            if (pendingCancelIdRef.current !== null) {
                speak("Efetuando o cancelamento...");
                handleCancelVoiceAction(pendingCancelIdRef.current);
            } else {
                speak("Não identifiquei qual é para cancelar. Diga 'Cancelar número' novamente.");
            }
        }

    }, [lastTranscript]); // O myAppointments não vai aqui para não entrar em loop

    // --- FUNÇÃO PARA SALVAR VIA VOZ ---
    const handleScheduleVoiceAction = async () => {
        if (!equipment || !date || !startTime || !endTime) {
            return speak('Faltam informações. Certifique-se de preencher o equipamento, data, início e término.');
        }

        const userId = localStorage.getItem('userId');
        if (!userId) {
            speak('Inicie sessão primeiro.');
            return navigate('/login');
        }

        try {
            const response = await fetch('http://localhost:3000/api/schedule', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, equipment, date, startTime, endTime })
            });
            
            if (response.ok) {
                speak(`Agendamento confirmado.`);
                alert(`✅ Agendado com sucesso!`);
                setEquipment(''); setDate(''); setStartTime(''); setEndTime('');
                fetchAgendamentos(userId);
            } else {
                speak(`Erro ao agendar.`);
            }
        } catch (error) { 
            speak('Erro de ligação com o servidor.');
        }
    };

    const handleSchedule = (e: React.FormEvent) => {
        e.preventDefault();
        handleScheduleVoiceAction();
    };

    const handleCancel = async (id: number) => {
        if (!window.confirm("Cancelar este agendamento?")) return;
        try {
            await fetch(`http://localhost:3000/api/appointments/${id}/cancel`, { method: 'PUT' });
            const userId = localStorage.getItem('userId');
            if(userId) fetchAgendamentos(userId);
        } catch (error) { console.error(error); }
    };

    const availableEndSlots = allSlots.filter(slot => !startTime || slot > startTime);

    return (
        <div className="container agendamento-page">
            <span className="sr-only" aria-live="polite">
                Página de agendamentos. Pressione Control e Espaço para ditar os comandos.
            </span>

            <div className="layout-grid">
                <div className="schedule-card form-card">
                    <div className="schedule-header">
                        <h2>Novo Agendamento</h2>
                        <p className="subtitle">Preencha os dados abaixo</p>
                    </div>

                    <form className="schedule-form" onSubmit={handleSchedule}>
                        <div className="form-group">
                            <label>Equipamento</label>
                            <select value={equipment} onChange={e => setEquipment(e.target.value)} required className="styled-input">
                                <option value="" disabled>Selecione o equipamento...</option>
                                {equipmentList.map((item, index) => <option key={index} value={item}>{item}</option>)}
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Data de Uso</label>
                            <input type="date" value={date} min={today} onChange={e => setDate(e.target.value)} required className="styled-input" />
                        </div>

                        <div className="time-row">
                            <div className="form-group half">
                                <label>Início</label>
                                <select value={startTime} onChange={e => { setStartTime(e.target.value); setEndTime(''); }} required className="styled-input">
                                    <option value="" disabled>--:--</option>
                                    {allSlots.slice(0, -1).map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>
                            <div className="form-group half">
                                <label>Término</label>
                                <select value={endTime} onChange={e => setEndTime(e.target.value)} required className="styled-input" disabled={!startTime}>
                                    <option value="" disabled>--:--</option>
                                    {availableEndSlots.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>
                        </div>

                        {startTime && endTime && (
                            <div className="duration-badge">⏱️ Duração: <strong>{getDuration()}</strong></div>
                        )}
                        <button type="submit" className="submit-button">Confirmar Reserva</button>
                    </form>
                </div>

                <div className="schedule-card list-card">
                    <div className="schedule-header">
                        <h2>Meus Agendamentos</h2>
                    </div>
                    
                    <div className="appointments-wrapper">
                        {myAppointments.length === 0 ? (
                            <div className="empty-state">
                                <span style={{fontSize: '2rem'}}>📅</span>
                                <p>Nenhum agendamento futuro.</p>
                            </div>
                        ) : (
                            <ul className="appointment-list">
                                {myAppointments.map((appt) => (
                                    <li key={appt.id} className="appt-item">
                                        <div className="appt-info">
                                            <strong>{appt.equipment}</strong>
                                            <span className="appt-date">{appt.date.split('-').reverse().join('/')}</span>
                                            <div className="appt-time">{appt.startTime} ➝ {appt.endTime}</div>
                                            <span className="status-tag agendado">{appt.status}</span>
                                        </div>
                                        <button onClick={() => handleCancel(appt.id)} className="cancel-btn" title="Cancelar">✕</button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
export default Agendamento;