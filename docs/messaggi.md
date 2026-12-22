# Richieste di accesso e messaggi

[API](../backend/docs/API.md) · [Configurazione del database](../backend/docs/README.md#richieste-di-accesso-su-un-database-esistente)

## Cosa funziona oggi

1. Un visitatore apre **Accedi → Richiedi accesso** e inserisce nome e numero di cellulare.
2. Il server salva i dati nella tabella indipendente `access_requests`. Il numero è un recapito dichiarato, ancora da verificare. La richiesta non abilita l'accesso.
3. Ogni apertura dell'area personale da parte di un amministratore ricarica le richieste. Se ce ne sono, il pannello visualizza il conteggio e un pulsante per ciascuna con nome, telefono e data.
4. L'amministratore seleziona la richiesta e verifica il recapito. Può cambiare il nome proposto per il login, correggere il numero, scegliere il ruolo e impostare una password di almeno 12 caratteri. Il ruolo iniziale è utente.
5. **Crea utente** registra l'account e rimuove la richiesta in una sola transazione. Una registrazione fallita lascia la richiesta disponibile. **Scarta richiesta** richiede conferma e rimuove soltanto la richiesta. Chiudendo la finestra la richiesta resta in attesa.
6. L'amministratore contatta manualmente la persona tramite un canale concordato. Evitare password in chiaro nei messaggi. Non esiste ancora un flusso di attivazione tramite link.
7. **Gestione utenti** mostra username, numero e ruolo. Da qui si può creare un account senza richiesta o usare la matita per modificarlo. Lasciare la nuova password vuota conserva quella attuale. Il login usa ancora username e password.

L'avviso è interno alla webapp. Nessun servizio esterno riceve dati e nessuna variabile per i messaggi è richiesta oggi.

## Proposta per gli invii futuri

### Scegliere il canale

| Canale | Destinatario | Quando usarlo | Cosa preparare |
| --- | --- | --- | --- |
| Telegram | Identificativo della chat | Prima prova con l'amministratore e utenti interessati | Bot creato con BotFather e conversazione avviata dal destinatario |
| WhatsApp Business Platform | Numero internazionale | Avvisi sul canale preferito dagli iscritti | Configurazione Business, consenso esplicito, modelli approvati quando richiesti e verifica dei costi |
| SMS | Numero internazionale | Verifica del numero con codice monouso o messaggi brevi | Provider, mittente abilitato e budget per gli invii |

Per iniziare proverei Telegram per il solo amministratore. Il numero di cellulare non consente a un bot Telegram di avviare una chat. L'amministratore apre il bot, preme **Avvia** e associa il proprio identificativo di chat. Per gli altri utenti si potrà aggiungere **Collega Telegram** nell'area personale, con un codice casuale monouso a scadenza breve.

Per WhatsApp e SMS raccogliere il prefisso internazionale e verificare la disponibilità del recapito prima di abilitarlo. La richiesta di accesso non equivale al consenso alla ricezione di notifiche sulle nuove birre.

Riferimenti per valutare l'integrazione al momento dell'attivazione: [bot Telegram](https://core.telegram.org/bots), [WhatsApp tramite Twilio](https://www.twilio.com/docs/whatsapp/api), [tariffe SMS per l'Italia](https://www.twilio.com/en-us/sms/pricing/it).

### Configurazione proposta

Esempio per il futuro. Queste variabili non sono ancora lette dal programma. Configurare solo il provider scelto nel backend e nelle variabili dello stack. Evitare di esporre token nel frontend, nel repository e nei log.

```dotenv
APP_NAME=Lattine di Birra
APP_URL=https://birre.example.org
NOTIFICATIONS_ENABLED=false
NOTIFICATION_PROVIDER=telegram
ADMIN_PHONE=
TELEGRAM_BOT_TOKEN=
TELEGRAM_ADMIN_CHAT_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
```

### Eventi e destinatari

- **Richiesta ricevuta** → amministratore. Esempio: «Nuova richiesta di accesso. Apri l'area amministratore per esaminarla». Il collegamento richiederà autenticazione e controllo del ruolo. I recapiti resteranno nella webapp.
- **Accesso approvato** → richiedente verificato. In futuro un link monouso con scadenza permetterà di scegliere la password senza inviarla nel messaggio.
- **Birra inserita** → utenti che hanno attivato l'avviso. Esempio: «Nuova birra nel catalogo · Aurora IPA, Birrificio Esempio, 5,4%, 33 cl». Aggiungere il collegamento alla scheda e, dove supportata, una foto.
- **Nuova recensione** → eventuale preferenza separata per chi ha inserito la birra.

### Implementazione suggerita

1. Aggiungere nell'area personale preferenze per evento e canale, disattivate inizialmente, con possibilità di revoca. Verificare i numeri prima di considerarli identificativi per il login.
2. Separare i modelli di messaggio dagli adattatori dei provider in `backend/src/notifications/`. Un unico punto di ingresso sceglierà il canale e controllerà le preferenze.
3. Accodare gli eventi in PostgreSQL nella stessa transazione dell'operazione che li genera. Salvare un identificativo univoco per evento e destinatario, stato, tentativi e data del prossimo invio. Evitare vincoli verso la tabella provvisoria delle richieste.
4. Elaborare la coda in background con limiti di invio, gestione dei duplicati e nuovi tentativi progressivi. Un guasto al provider non deve interrompere l'inserimento della birra.
5. Per i soli invii bastano connessioni HTTPS in uscita dal backend. Mantenere i container sulla rete `reverse-proxy` senza pubblicare porte. Per eventuali risposte o conferme di consegna valutare polling o webhook autenticati tramite il proxy.
6. Prima di attivare gli invii per tutti, provare con un destinatario di test e verificare errori, disiscrizione e assenza di dati sensibili nei log.
