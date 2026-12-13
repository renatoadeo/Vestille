"use client";

/* Acesso à conta: e-mail e senha (Entrar / Criar conta) como caminho principal, porque funciona com o
   preenchimento automático do iPhone e dos navegadores; o link mágico por e-mail continua como opção.
   Os e-mails (confirmação, redefinição e link) saem por nao-responda@vestille.com.br, com modelos em português no Supabase. */
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { LogoCompleto } from "./Thumb";
import { Assinatura } from "./RegistrarSW";
import { EscolherCidade } from "./Clima";
import type { ClimaReal } from "@/lib/useClima";

export type ModoConta = "entrar" | "criar" | "link" | "esqueci" | "nova-senha";
const MIN_SENHA = 8;

/** Traduz os erros mais comuns do Supabase Auth. */
function traduzir(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login credentials"))
    return "E-mail ou senha incorretos. Se você sempre entrou pelo link do e-mail, crie uma senha em “Esqueci minha senha”.";
  if (m.includes("email not confirmed")) return "Falta confirmar o e-mail. Abra o link que enviamos para concluir o cadastro.";
  if (m.includes("already registered")) return "Este e-mail já tem conta. Entre com a sua senha.";
  if (m.includes("password should be") || m.includes("weak")) return `A senha precisa ter pelo menos ${MIN_SENHA} caracteres, com letras e números.`;
  if (m.includes("same password") || m.includes("different from the old")) return "A nova senha precisa ser diferente da anterior.";
  if (m.includes("rate limit") || m.includes("security purposes")) return "Muitas tentativas seguidas. Espere um minuto e tente de novo.";
  if (m.includes("invalid email") || m.includes("unable to validate email")) return "Confira o e-mail digitado.";
  return "Não foi possível concluir agora. Tente de novo em alguns minutos.";
}

export function Conta({
  email,
  modoInicial = "entrar",
  clima,
  fechar,
}: {
  email?: string;
  modoInicial?: ModoConta;
  /** Cidade do perfil, usada na previsão do tempo do planejador e do "O que vestir hoje?". */
  clima?: ClimaReal;
  fechar: () => void;
}) {
  const [editandoCidade, setEditandoCidade] = useState(false);
  const [modo, setModo] = useState<ModoConta>(modoInicial);
  const [valor, setValor] = useState("");
  const [senha, setSenha] = useState("");
  const [ver, setVer] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<{ titulo: string; texto: string } | null>(null);

  const trocar = (m: ModoConta) => {
    setModo(m);
    setErro(null);
    setSenha("");
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    const mail = valor.trim();
    if ((modo === "criar" || modo === "nova-senha") && senha.length < MIN_SENHA) {
      setErro(`A senha precisa ter pelo menos ${MIN_SENHA} caracteres.`);
      return;
    }
    setEnviando(true);
    try {
      if (modo === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password: senha });
        if (error) throw error;
        fechar();
      } else if (modo === "criar") {
        const { data, error } = await supabase.auth.signUp({ email: mail, password: senha, options: { emailRedirectTo: location.origin } });
        if (error) throw error;
        // E-mail já cadastrado: o Supabase devolve um usuário sem identidades, sem dizer que existe
        if (data.user && !data.user.identities?.length) {
          setErro("Este e-mail já tem conta. Entre com a sua senha ou use “Esqueci minha senha”.");
          setModo("entrar");
        } else if (data.session) fechar();
        else setFeito({ titulo: "Confirme seu e-mail", texto: `Enviamos um link para ${mail}. Abra o link para ativar a conta e entrar.` });
      } else if (modo === "link") {
        const { error } = await supabase.auth.signInWithOtp({ email: mail, options: { emailRedirectTo: location.origin } });
        if (error) throw error;
        setFeito({ titulo: "Confira seu e-mail", texto: `Enviamos um link de acesso para ${mail}. Abra o link neste aparelho para entrar.` });
      } else if (modo === "esqueci") {
        const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: location.origin });
        if (error) throw error;
        setFeito({ titulo: "Confira seu e-mail", texto: `Se houver uma conta com ${mail}, chega em instantes um link para criar uma nova senha.` });
      } else {
        const { error } = await supabase.auth.updateUser({ password: senha });
        if (error) throw error;
        setFeito({ titulo: "Senha atualizada", texto: "Pronto. Da próxima vez, entre com o seu e-mail e a nova senha." });
      }
    } catch (err) {
      setErro(traduzir(err instanceof Error ? err.message : String(err)));
    } finally {
      setEnviando(false);
    }
  };

  const fundo = (e: React.MouseEvent) => e.target === e.currentTarget && fechar();

  if (email && modo !== "nova-senha")
    return (
      <div className="sheet-bg" onClick={fundo}>
        <div className="sheet" role="dialog" aria-label="Conta">
          <h2>Minha conta</h2>
          <p className="lead">Conectado como {email}. Seu closet fica salvo na nuvem.</p>
          {clima &&
            (editandoCidade ? (
              <EscolherCidade atual={clima.cidade} salvar={clima.salvarCidade} fechar={() => setEditandoCidade(false)} />
            ) : (
              <p className="conta-cidade">
                <span>
                  Cidade da previsão do tempo: <b>{clima.cidade ? `${clima.cidade.nome}${clima.cidade.regiao ? `, ${clima.cidade.regiao}` : ""}` : "não informada"}</b>
                </span>{" "}
                <button type="button" className="link pequeno" onClick={() => setEditandoCidade(true)}>
                  {clima.cidade ? "Trocar" : "Informar"}
                </button>
              </p>
            ))}
          <div className="row">
            <button
              className="btn ghost"
              onClick={async () => {
                await supabase.auth.signOut();
                fechar();
              }}
            >
              Sair
            </button>
            <button className="btn ghost" onClick={() => trocar("nova-senha")}>
              Mudar senha
            </button>
            <button className="btn" onClick={fechar}>
              Fechar
            </button>
          </div>
        </div>
      </div>
    );

  if (feito)
    return (
      <div className="sheet-bg" onClick={fundo}>
        <div className="sheet" role="dialog" aria-label={feito.titulo}>
          <h2>{feito.titulo}</h2>
          <p className="lead">{feito.texto}</p>
          <button className="btn" onClick={fechar}>
            Ok
          </button>
        </div>
      </div>
    );

  const comSenha = modo === "entrar" || modo === "criar" || modo === "nova-senha";
  const titulo = { entrar: "Entrar", criar: "Criar conta", link: "Entrar sem senha", esqueci: "Esqueci minha senha", "nova-senha": "Nova senha" }[modo];
  const botao = {
    entrar: "Entrar",
    criar: "Criar conta",
    link: "Enviar link",
    esqueci: "Enviar link",
    "nova-senha": "Salvar senha",
  }[modo];

  return (
    <div className="sheet-bg" onClick={fundo}>
      <div className="sheet acesso" role="dialog" aria-label={titulo}>
        <form onSubmit={enviar}>
          <LogoCompleto />
          {(modo === "entrar" || modo === "criar") && (
            <div className="acesso-abas" role="tablist" aria-label="Acesso">
              <button type="button" role="tab" aria-selected={modo === "entrar"} onClick={() => trocar("entrar")}>
                Entrar
              </button>
              <button type="button" role="tab" aria-selected={modo === "criar"} onClick={() => trocar("criar")}>
                Criar conta
              </button>
            </div>
          )}
          {modo !== "entrar" && modo !== "criar" && <h2>{titulo}</h2>}
          {modo === "link" && <p className="lead">Mandamos um link de acesso para o seu e-mail. É só tocar nele para entrar.</p>}
          {modo === "esqueci" && <p className="lead">Informe o e-mail da conta. Enviamos um link para você criar uma nova senha.</p>}
          {modo === "nova-senha" && <p className="lead">Escolha a nova senha da sua conta, com pelo menos {MIN_SENHA} caracteres.</p>}

          {modo !== "nova-senha" && (
            <label className="f full">
              E-mail
              <input
                type="email"
                name="email"
                required
                autoComplete={comSenha ? "username" : "email"}
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
                value={valor}
                onChange={(e) => setValor(e.target.value)}
              />
            </label>
          )}
          {comSenha && (
            <label className="f full">
              Senha
              <span className="campo-senha">
                <input
                  type={ver ? "text" : "password"}
                  name="password"
                  required
                  minLength={modo === "entrar" ? undefined : MIN_SENHA}
                  autoComplete={modo === "entrar" ? "current-password" : "new-password"}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                />
                <button type="button" className="ver-senha" onClick={() => setVer(!ver)} aria-label={ver ? "Esconder senha" : "Mostrar senha"}>
                  {ver ? "Esconder" : "Mostrar"}
                </button>
              </span>
            </label>
          )}
          {modo === "entrar" && (
            <button type="button" className="link pequeno esqueci" onClick={() => trocar("esqueci")}>
              Esqueci minha senha
            </button>
          )}
          {modo === "criar" && <p className="note">Mínimo de {MIN_SENHA} caracteres. Enviamos um e-mail para confirmar a conta.</p>}

          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}
          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn acesso-principal" type="submit" disabled={enviando}>
              {enviando ? "Aguarde…" : botao}
            </button>
            <button className="btn ghost" type="button" onClick={fechar}>
              Cancelar
            </button>
          </div>

          {(modo === "entrar" || modo === "criar") && (
            <p className="acesso-alt">
              <button type="button" className="link pequeno" onClick={() => trocar("link")}>
                Ou entrar com link por e-mail (sem senha)
              </button>
            </p>
          )}
          {(modo === "link" || modo === "esqueci") && (
            <p className="acesso-alt">
              <button type="button" className="link pequeno" onClick={() => trocar("entrar")}>
                Voltar para entrar com senha
              </button>
            </p>
          )}
          <Assinatura />
        </form>
      </div>
    </div>
  );
}
