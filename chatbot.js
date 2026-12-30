
/* =========================================================
   FarmXT Assistant - Professional Website Chatbot
   Standalone design - CSS is included in this JavaScript
========================================================= */

document.addEventListener("DOMContentLoaded", function () {
    "use strict";

    // Prevent duplicate chatbot widgets
    if (document.getElementById("farmxtChatbotWindow")) return;

    /* =====================================================
       CHATBOT HTML
    ===================================================== */

    const chatbotHTML = `
        <!-- Floating Chat Button -->
        <button id="farmxtChatbotButton"
                class="farmxt-chatbot-button"
                type="button"
                aria-label="Open FarmXT Assistant">
            <span class="farmxt-launcher-icon">
                <svg viewBox="0 0 24 24">
                    <path d="M12 3a8 8 0 0 0-8 8v5a2 2 0 0 0 2 2h2v-6H6v-1a6 6 0 0 1 12 0v1h-2v6h2a2 2 0 0 0 2-2v-5a8 8 0 0 0-8-8Z"/>
                    <path d="M8 18a4 4 0 0 0 4 3h2"/>
                </svg>
            </span>
            <span>Chat with us</span>
            <span class="farmxt-launcher-dot"></span>
        </button>

        <!-- Chat Window -->
        <section id="farmxtChatbotWindow"
                 class="farmxt-chatbot-window"
                 role="dialog"
                 aria-label="FarmXT Assistant"
                 aria-hidden="true">

            <!-- Header -->
            <header class="farmxt-chatbot-header">

                <div class="farmxt-chatbot-brand">
                    <div class="farmxt-chatbot-avatar">F</div>

                    <div>
                        <h3>FarmXT Assistant</h3>
                        <div class="farmxt-chatbot-status">
                            <span></span> Online · Here to help
                        </div>
                    </div>
                </div>

                <div class="farmxt-chatbot-header-actions">

                    <select id="farmxtChatbotLanguage"
                            class="farmxt-chatbot-language"
                            aria-label="Select language">
                        <option value="en-US">English</option>
                        <option value="te-IN">తెలుగు</option>
                        <option value="hi-IN">हिन्दी</option>
                        <option value="ta-IN">தமிழ்</option>
                        <option value="kn-IN">ಕನ್ನಡ</option>
                    </select>

                    <button id="farmxtChatbotClear"
                            class="farmxt-chatbot-icon-button"
                            type="button"
                            title="Clear chat"
                            aria-label="Clear chat">
                        <svg viewBox="0 0 24 24">
                            <path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/>
                        </svg>
                    </button>

                    <button id="farmxtChatbotClose"
                            class="farmxt-chatbot-icon-button"
                            type="button"
                            title="Minimize chat"
                            aria-label="Minimize chat">
                        <svg viewBox="0 0 24 24">
                            <path d="M5 12h14"/>
                        </svg>
                    </button>

                </div>
            </header>

            <!-- Introduction -->
            <div class="farmxt-chatbot-intro">
                <span>FARMXT SUPPORT</span>
                <strong>How can we help you today?</strong>
                <p>Ask us about farming, products, orders or using FarmXT.</p>
            </div>

            <!-- Messages -->
            <div id="farmxtChatbotMessages"
                 class="farmxt-chatbot-messages"
                 aria-live="polite">

                <div class="farmxt-chatbot-welcome">
                    <div class="farmxt-welcome-avatar">F</div>

                    <div class="farmxt-welcome-content">
                        <div class="farmxt-welcome-name">
                            FarmXT Assistant
                        </div>

                        <div class="farmxt-welcome-bubble">
                            Hello! Welcome to FarmXT.
                            What would you like help with?
                        </div>

                        <span class="farmxt-message-time"></span>
                    </div>
                </div>

            </div>

            <!-- Typing Indicator -->
            <div id="farmxtChatbotTyping"
                 class="farmxt-typing">
                <span></span>
                <span></span>
                <span></span>
                <small>Assistant is typing</small>
            </div>

            <!-- Image Input -->
            <input type="file"
                   id="farmxtChatbotImageInput"
                   accept="image/*"
                   capture="environment"
                   hidden>

            <!-- Message Input -->
            <div class="farmxt-chatbot-composer">

                <div class="farmxt-chatbot-input-area">

                    <button id="farmxtChatbotMic"
                            class="farmxt-chatbot-tool"
                            type="button"
                            title="Voice input"
                            aria-label="Voice input">
                        <svg viewBox="0 0 24 24">
                            <rect x="9" y="3" width="6" height="12" rx="3"/>
                            <path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8"/>
                        </svg>
                    </button>

                    <button id="farmxtChatbotCamera"
                            class="farmxt-chatbot-tool"
                            type="button"
                            title="Upload image"
                            aria-label="Upload image">
                        <svg viewBox="0 0 24 24">
                            <path d="M4 7h3l1.5-2h7L17 7h3v12H4z"/>
                            <circle cx="12" cy="13" r="3.5"/>
                        </svg>
                    </button>

                    <input type="text"
                           id="farmxtChatbotInput"
                           class="farmxt-chatbot-input"
                           placeholder="Type your message..."
                           maxlength="500"
                           autocomplete="off"
                           aria-label="Type your message">

                    <button id="farmxtChatbotSend"
                            class="farmxt-chatbot-send"
                            type="button"
                            aria-label="Send message">
                        <svg viewBox="0 0 24 24">
                            <path d="m4 4 17 8-17 8 3-8-3-8Z"/>
                            <path d="M7 12h14"/>
                        </svg>
                    </button>

                </div>

                <div class="farmxt-chatbot-footnote">
                    FarmXT Assistant · Your farming support companion
                </div>

            </div>
        </section>
    `;

    document.body.insertAdjacentHTML("beforeend", chatbotHTML);


    /* =====================================================
       CHATBOT CSS
    ===================================================== */

    const chatbotCSS = `
        .farmxt-chatbot-button,
        .farmxt-chatbot-window,
        .farmxt-chatbot-window * {
            box-sizing: border-box;
        }
/* =====================================================
   FARMXT CHATBOT - RESPONSIVE STYLE PROTECTION
   Protects chatbot from website-wide CSS
===================================================== */

#farmxtChatbotButton {
    position: fixed !important;
    right: 24px !important;
    bottom: 24px !important;
    left: auto !important;
    top: auto !important;

    width: auto !important;
    max-width: calc(100vw - 32px) !important;
    min-width: 0 !important;
    height: auto !important;
    min-height: 54px !important;

    display: flex !important;
    flex-direction: row !important;
    align-items: center !important;
    justify-content: center !important;

    padding: 8px 17px 8px 9px !important;
    margin: 0 !important;

    font-family: Arial, sans-serif !important;
    font-size: 14px !important;
    font-weight: 600 !important;
    line-height: 1.2 !important;
    letter-spacing: normal !important;
    text-transform: none !important;
    white-space: nowrap !important;

    border-radius: 50px !important;
    box-sizing: border-box !important;
    overflow: hidden !important;
}

#farmxtChatbotButton * {
    box-sizing: border-box !important;
    font-family: Arial, sans-serif !important;
    font-size: inherit !important;
    line-height: inherit !important;
    letter-spacing: normal !important;
    text-transform: none !important;
}

#farmxtChatbotButton .farmxt-launcher-icon {
    width: 38px !important;
    height: 38px !important;
    min-width: 38px !important;
    max-width: 38px !important;
    flex: 0 0 38px !important;
}

#farmxtChatbotButton .farmxt-launcher-icon svg {
    width: 22px !important;
    height: 22px !important;
}

#farmxtChatbotButton .farmxt-launcher-dot {
    width: 8px !important;
    height: 8px !important;
    min-width: 8px !important;
    flex: 0 0 8px !important;
}

#farmxtChatbotWindow {
    position: fixed !important;
    right: 24px !important;
    bottom: 24px !important;
    left: auto !important;
    top: auto !important;

    width: min(390px, calc(100vw - 32px)) !important;
    height: min(640px, calc(100dvh - 32px)) !important;

    min-width: 0 !important;
    min-height: 0 !important;
    max-width: calc(100vw - 32px) !important;
    max-height: calc(100dvh - 32px) !important;

    margin: 0 !important;
    padding: 0 !important;

    overflow: hidden !important;
    box-sizing: border-box !important;
    font-family: Arial, sans-serif !important;
    font-size: 13px !important;
    line-height: 1.5 !important;
    text-align: left !important;
}

#farmxtChatbotWindow *,
#farmxtChatbotWindow *::before,
#farmxtChatbotWindow *::after {
    box-sizing: border-box !important;
    font-family: Arial, sans-serif !important;
    letter-spacing: normal !important;
    text-transform: none !important;
}

#farmxtChatbotWindow h3 {
    margin: 0 !important;
    padding: 0 !important;
    font-size: 15px !important;
    line-height: 1.3 !important;
}

#farmxtChatbotWindow p {
    margin: 4px 0 0 !important;
    font-size: 10px !important;
    line-height: 1.5 !important;
}

#farmxtChatbotWindow button {
    min-width: 0 !important;
    max-width: none !important;
    height: auto;
    margin: 0 !important;
    text-transform: none !important;
    letter-spacing: normal !important;
}

#farmxtChatbotWindow input {
    min-width: 0 !important;
    max-width: 100% !important;
    margin: 0 !important;
    font-size: 12px !important;
}

#farmxtChatbotWindow .farmxt-chatbot-header {
    flex-shrink: 0 !important;
}

#farmxtChatbotWindow .farmxt-chatbot-intro {
    flex-shrink: 0 !important;
}

#farmxtChatbotWindow .farmxt-chatbot-messages {
    flex: 1 1 auto !important;
    min-height: 0 !important;
    overflow-y: auto !important;
}

#farmxtChatbotWindow .farmxt-chatbot-composer {
    flex-shrink: 0 !important;
}

@media (max-width: 520px) {
    #farmxtChatbotButton {
        right: 14px !important;
        bottom: 14px !important;
    }

    #farmxtChatbotWindow {
        right: 8px !important;
        bottom: 8px !important;
        width: calc(100vw - 16px) !important;
        height: calc(100dvh - 16px) !important;
        max-height: calc(100dvh - 16px) !important;
        border-radius: 18px !important;
    }
}


        .farmxt-chatbot-button {
            position: fixed !important;
            right: 26px !important;
            bottom: 24px !important;
            z-index: 99998 !important;
            display: flex;
            align-items: center;
            gap: 11px;
            padding: 12px 19px 12px 13px;
            border: 1px solid rgba(255,255,255,.25);
            border-radius: 999px;
            background: linear-gradient(135deg,#8b28d8,#5b16a0,#3d0b72);
            color: white;
            font: 600 14px Poppins,Arial,sans-serif;
            box-shadow: 0 10px 30px rgba(47,5,78,.38);
            cursor: pointer;
            transition: .2s;
        }

        .farmxt-chatbot-button:hover {
            transform: translateY(-3px);
            box-shadow: 0 14px 34px rgba(47,5,78,.48);
        }

        .farmxt-launcher-icon {
            width: 39px;
            height: 39px;
            display: grid;
            place-items: center;
            border-radius: 50%;
            background: rgba(255,255,255,.17);
        }

        .farmxt-launcher-icon svg {
            width: 23px;
            height: 23px;
            fill: none;
            stroke: white;
            stroke-width: 1.7;
            stroke-linecap: round;
            stroke-linejoin: round;
        }

        .farmxt-launcher-dot {
            width: 9px;
            height: 9px;
            border-radius: 50%;
            background: #62e6a2;
            box-shadow: 0 0 0 3px rgba(98,230,162,.15);
        }

        .farmxt-chatbot-window {
            position: fixed !important;
            right: 26px !important;
            bottom: 24px !important;
            z-index: 99999 !important;
            width: min(390px,calc(100vw - 32px)) !important;
            height: min(640px,calc(100vh - 48px)) !important;
            min-height: 440px;
            display: none;
            flex-direction: column;
            overflow: hidden;
            border: 1px solid rgba(122,67,166,.25);
            border-radius: 22px;
            background: white;
            color: #241531;
            box-shadow: 0 22px 70px rgba(27,5,43,.35);
            font-family: Poppins,Arial,sans-serif;
        }

        .farmxt-chatbot-header {
            min-height: 82px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 14px 15px;
            background: linear-gradient(120deg,#741bb5,#4a0b79);
            color: white;
        }

        .farmxt-chatbot-brand {
            display: flex;
            align-items: center;
            gap: 11px;
        }

        .farmxt-chatbot-avatar {
            width: 45px;
            height: 45px;
            flex: 0 0 45px;
            display: grid;
            place-items: center;
            border: 1px solid rgba(255,255,255,.3);
            border-radius: 15px;
            background: rgba(255,255,255,.16);
            color: white;
            font-size: 21px;
            font-weight: 700;
        }

        .farmxt-chatbot-brand h3 {
            margin: 0;
            color: white;
            font-size: 15px;
            font-weight: 600;
        }

        .farmxt-chatbot-status {
            display: flex;
            align-items: center;
            gap: 6px;
            margin-top: 4px;
            color: #eadcf7;
            font-size: 10px;
        }

        .farmxt-chatbot-status span {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: #64e6a4;
        }

        .farmxt-chatbot-header-actions {
            display: flex;
            align-items: center;
            gap: 5px;
        }

        .farmxt-chatbot-language {
            max-width: 83px;
            padding: 7px 4px;
            border: 1px solid rgba(255,255,255,.25);
            border-radius: 8px;
            outline: none;
            background: rgba(255,255,255,.12);
            color: white;
            font: 500 10px Poppins,Arial,sans-serif;
        }

        .farmxt-chatbot-language option {
            color: #241531;
            background: white;
        }

        .farmxt-chatbot-icon-button {
            width: 31px;
            height: 31px;
            display: grid;
            place-items: center;
            border: 0;
            border-radius: 9px;
            background: rgba(255,255,255,.12);
            color: white;
            cursor: pointer;
        }

        .farmxt-chatbot-icon-button:hover {
            background: rgba(255,255,255,.24);
        }

        .farmxt-chatbot-icon-button svg,
        .farmxt-chatbot-tool svg,
        .farmxt-chatbot-send svg {
            width: 17px;
            height: 17px;
            fill: none;
            stroke: currentColor;
            stroke-width: 1.8;
            stroke-linecap: round;
            stroke-linejoin: round;
        }

        .farmxt-chatbot-intro {
            padding: 17px 19px 13px;
            background: linear-gradient(180deg,#faf6ff,#fff);
        }

        .farmxt-chatbot-intro span {
            display: block;
            margin-bottom: 5px;
            color: #8b43bc;
            font-size: 9px;
            font-weight: 700;
            letter-spacing: 1.5px;
        }

        .farmxt-chatbot-intro strong {
            display: block;
            color: #29143b;
            font-size: 15px;
            font-weight: 600;
        }

        .farmxt-chatbot-intro p {
            margin: 4px 0 0;
            color: #776b80;
            font-size: 10px;
            line-height: 1.5;
        }

        .farmxt-chatbot-messages {
            flex: 1;
            min-height: 0;
            overflow-y: auto;
            padding: 17px 15px 12px;
            background: white;
            scroll-behavior: smooth;
        }

        .farmxt-chatbot-messages::-webkit-scrollbar {
            width: 5px;
        }

        .farmxt-chatbot-messages::-webkit-scrollbar-thumb {
            border-radius: 10px;
            background: #dfd2e9;
        }

        .farmxt-chatbot-welcome,
        .farmxt-bot-wrapper,
        .farmxt-user-wrapper {
            display: flex;
            gap: 8px;
            margin-bottom: 14px;
        }

        .farmxt-welcome-avatar,
        .farmxt-bot-wrapper::before {
            width: 27px;
            height: 27px;
            flex: 0 0 27px;
            display: grid;
            place-items: center;
            border-radius: 10px;
            background: #f0e4fb;
            color: #7020a6;
            font-size: 12px;
            font-weight: 700;
        }

        .farmxt-bot-wrapper::before {
            content: "F";
        }

        .farmxt-welcome-content {
            max-width: 85%;
        }

        .farmxt-welcome-name {
            margin-bottom: 5px;
            color: #796c83;
            font-size: 10px;
            font-weight: 600;
        }

        .farmxt-welcome-bubble,
        .farmxt-message {
            max-width: 100%;
            padding: 10px 12px;
            border-radius: 4px 14px 14px 14px;
            background: #f4eff8;
            color: #33243d;
            font-size: 11px;
            line-height: 1.65;
            overflow-wrap: anywhere;
            white-space: pre-wrap;
        }

        .farmxt-bot-wrapper {
            align-items: flex-start;
        }

        .farmxt-bot-message {
            max-width: 82%;
        }

        .farmxt-user-wrapper {
            flex-direction: column;
            align-items: flex-end;
        }

        .farmxt-user-message {
            max-width: 84%;
            border-radius: 14px 4px 14px 14px;
            background: linear-gradient(135deg,#7620b5,#5a1590);
            color: white;
        }

        .farmxt-message-time {
            display: block;
            margin-top: 4px;
            color: #9a8fa1;
            font-size: 9px;
        }

        .farmxt-user-wrapper .farmxt-message-time {
            text-align: right;
        }

        .farmxt-user-image {
            max-width: 190px;
            max-height: 180px;
            object-fit: cover;
            border: 3px solid #f0e4fb;
            border-radius: 14px;
        }

        .farmxt-typing {
            display: none;
            align-items: center;
            gap: 4px;
            padding: 0 18px 9px;
            background: white;
        }

        .farmxt-typing span {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: #8b43bc;
            animation: farmxtTyping 1s infinite ease-in-out;
        }

        .farmxt-typing span:nth-child(2) {
            animation-delay: .15s;
        }

        .farmxt-typing span:nth-child(3) {
            animation-delay: .3s;
        }

        .farmxt-typing small {
            margin-left: 5px;
            color: #93869c;
            font-size: 9px;
        }

        @keyframes farmxtTyping {
            0%,60%,100% {
                transform: translateY(0);
                opacity: .45;
            }
            30% {
                transform: translateY(-4px);
                opacity: 1;
            }
        }

        .farmxt-chatbot-composer {
            padding: 10px 13px 9px;
            border-top: 1px solid #eee7f2;
            background: white;
        }

        .farmxt-chatbot-input-area {
            display: flex;
            align-items: center;
            gap: 5px;
            min-height: 48px;
            padding: 5px 6px;
            border: 1px solid #e7dced;
            border-radius: 14px;
            background: #fbf9fd;
        }

        .farmxt-chatbot-input-area:focus-within {
            border-color: #a76bca;
            box-shadow: 0 0 0 3px rgba(126,40,174,.08);
        }

        .farmxt-chatbot-tool {
            width: 31px;
            height: 34px;
            flex: 0 0 31px;
            display: grid;
            place-items: center;
            border: 0;
            border-radius: 9px;
            background: transparent;
            color: #806a8c;
            cursor: pointer;
        }

        .farmxt-chatbot-tool:hover {
            background: #f0e5f7;
            color: #7020a6;
        }

        .farmxt-chatbot-tool.recording {
            background: #fee2e2;
            color: #dc2626;
        }

        .farmxt-chatbot-input {
            width: 100%;
            min-width: 0;
            height: 35px;
            padding: 0 5px;
            border: 0 !important;
            outline: 0 !important;
            background: transparent !important;
            box-shadow: none !important;
            color: #2e2038;
            font: 400 11px Poppins,Arial,sans-serif;
        }

        .farmxt-chatbot-input::placeholder {
            color: #a79bad;
        }

        .farmxt-chatbot-send {
            width: 35px;
            height: 35px;
            flex: 0 0 35px;
            display: grid;
            place-items: center;
            border: 0;
            border-radius: 11px;
            background: linear-gradient(135deg,#8527c1,#5a148e);
            color: white;
            cursor: pointer;
        }

        .farmxt-chatbot-send:hover {
            filter: brightness(1.12);
        }

        .farmxt-chatbot-footnote {
            padding-top: 7px;
            text-align: center;
            color: #a397aa;
            font-size: 8px;
        }

        @media(max-width:520px) {
            .farmxt-chatbot-button {
                right: 16px !important;
                bottom: 16px !important;
            }

            .farmxt-chatbot-window {
                right: 8px !important;
                bottom: 8px !important;
                width: calc(100vw - 16px) !important;
                height: calc(100dvh - 16px) !important;
                max-height: 680px;
                min-height: 420px;
                border-radius: 18px;
            }

            .farmxt-chatbot-header {
                padding: 12px;
            }

            .farmxt-chatbot-intro {
                padding: 13px 15px 10px;
            }
        }

        @media(prefers-reduced-motion:reduce) {
            .farmxt-typing span {
                animation: none;
            }
        }

        /*
           The site stylesheet contains page-specific chatbot rules left over
           from older widgets.  Keep this widget self-contained so those
           rules cannot stretch its header or clip the support introduction.
        */
        #farmxtChatbotWindow .farmxt-chatbot-header {
            min-height: 82px !important;
            height: auto !important;
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            gap: 8px !important;
            padding: 14px 15px !important;
            margin: 0 !important;
            overflow: visible !important;
            background: linear-gradient(120deg,#741bb5,#4a0b79) !important;
        }

        #farmxtChatbotWindow .farmxt-chatbot-brand,
        #farmxtChatbotWindow .farmxt-chatbot-header-actions {
            display: flex !important;
            align-items: center !important;
            min-width: 0 !important;
            margin: 0 !important;
        }

        #farmxtChatbotWindow .farmxt-chatbot-brand {
            gap: 11px !important;
        }

        #farmxtChatbotWindow .farmxt-chatbot-header-actions {
            gap: 5px !important;
            flex: 0 0 auto !important;
        }

        #farmxtChatbotWindow .farmxt-chatbot-intro {
            position: static !important;
            display: block !important;
            width: 100% !important;
            min-height: 0 !important;
            height: auto !important;
            margin: 0 !important;
            padding: 17px 19px 13px !important;
            overflow: visible !important;
            background: linear-gradient(180deg,#faf6ff,#fff) !important;
        }

        #farmxtChatbotWindow .farmxt-chatbot-intro span,
        #farmxtChatbotWindow .farmxt-chatbot-intro strong,
        #farmxtChatbotWindow .farmxt-chatbot-intro p {
            position: static !important;
            display: block !important;
            width: auto !important;
            min-height: 0 !important;
            height: auto !important;
            padding: 0 !important;
            text-align: left !important;
            white-space: normal !important;
            overflow: visible !important;
        }

        #farmxtChatbotWindow .farmxt-chatbot-intro span {
            margin: 0 0 5px !important;
            color: #8b43bc !important;
            font-size: 9px !important;
            font-weight: 700 !important;
            line-height: 1.25 !important;
            letter-spacing: 1.5px !important;
        }

        #farmxtChatbotWindow .farmxt-chatbot-intro strong {
            margin: 0 !important;
            color: #29143b !important;
            font-size: 15px !important;
            font-weight: 600 !important;
            line-height: 1.3 !important;
        }

        #farmxtChatbotWindow .farmxt-chatbot-intro p {
            margin: 4px 0 0 !important;
            color: #776b80 !important;
            font-size: 10px !important;
            line-height: 1.5 !important;
        }

        #farmxtChatbotWindow .farmxt-chatbot-messages {
            display: block !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 17px 15px 12px !important;
            background: #fff !important;
        }

        #farmxtChatbotWindow .farmxt-chatbot-composer {
            display: block !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 10px 13px 9px !important;
            background: #fff !important;
        }

        @media(max-width:520px) {
            #farmxtChatbotWindow .farmxt-chatbot-header {
                padding: 12px !important;
            }

            #farmxtChatbotWindow .farmxt-chatbot-intro {
                padding: 13px 15px 10px !important;
            }
        }
    `;

    const styleElement = document.createElement("style");
    styleElement.id = "farmxt-chatbot-styles";
    styleElement.textContent = chatbotCSS;
    document.head.appendChild(styleElement);


    /* =====================================================
       ELEMENT REFERENCES
    ===================================================== */

    const $ = id => document.getElementById(id);

    const chatbotButton = $("farmxtChatbotButton");
    const chatbotWindow = $("farmxtChatbotWindow");
    const chatbotClose = $("farmxtChatbotClose");
    const chatbotClear = $("farmxtChatbotClear");
    const chatbotInput = $("farmxtChatbotInput");
    const chatbotSend = $("farmxtChatbotSend");
    const chatbotMessages = $("farmxtChatbotMessages");
    const chatbotTyping = $("farmxtChatbotTyping");
    const chatbotMic = $("farmxtChatbotMic");
    const chatbotCamera = $("farmxtChatbotCamera");
    const chatbotImageInput = $("farmxtChatbotImageInput");
    const chatbotLanguage = $("farmxtChatbotLanguage");


    /* =====================================================
       OPEN AND CLOSE
    ===================================================== */

    function openChat() {
        chatbotWindow.style.display = "flex";
        chatbotWindow.setAttribute("aria-hidden", "false");
        chatbotButton.style.display = "none";
        chatbotInput.focus();
    }

    function closeChat() {
        chatbotWindow.style.display = "none";
        chatbotWindow.setAttribute("aria-hidden", "true");
        chatbotButton.style.display = "flex";
    }

    chatbotButton.addEventListener("click", openChat);
    chatbotClose.addEventListener("click", closeChat);

    document.addEventListener("keydown", function(event) {
        if (event.key === "Escape" &&
            chatbotWindow.style.display === "flex") {
            closeChat();
        }
    });


    /* =====================================================
       MESSAGE FUNCTIONS
    ===================================================== */

    function getCurrentTime() {
        return new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function scrollToBottom() {
        chatbotMessages.scrollTop =
            chatbotMessages.scrollHeight;
    }

    function addUserMessage(message) {
        const wrapper = document.createElement("div");
        wrapper.className = "farmxt-user-wrapper";

        const bubble = document.createElement("div");
        bubble.className =
            "farmxt-message farmxt-user-message";
        bubble.textContent = message;

        const time = document.createElement("span");
        time.className = "farmxt-message-time";
        time.textContent = getCurrentTime();

        wrapper.append(bubble, time);
        chatbotMessages.appendChild(wrapper);

        scrollToBottom();
    }

    function addBotMessage(message) {
        const wrapper = document.createElement("div");
        wrapper.className = "farmxt-bot-wrapper";

        const bubble = document.createElement("div");
        bubble.className =
            "farmxt-message farmxt-bot-message";
        bubble.textContent = message;

        const time = document.createElement("span");
        time.className = "farmxt-message-time";
        time.textContent = getCurrentTime();

        const content = document.createElement("div");
        content.append(bubble, time);

        wrapper.appendChild(content);
        chatbotMessages.appendChild(wrapper);

        scrollToBottom();
    }

    function showTypingIndicator() {
        chatbotTyping.style.display = "flex";
        scrollToBottom();
    }

    function hideTypingIndicator() {
        chatbotTyping.style.display = "none";
    }


    /* =====================================================
       SEND MESSAGE
    ===================================================== */

    function sendMessage() {
        const message = chatbotInput.value.trim();

        if (!message) return;

        addUserMessage(message);
        chatbotInput.value = "";

        showTypingIndicator();

        setTimeout(function() {
            hideTypingIndicator();

            addBotMessage(
                "FarmXT can help with crop listings, buyer requirements, " +
                "orders, deliveries, and account setup. For account access, " +
                "use the login page for your FarmXT role."
            );

        }, 900);
    }

    chatbotSend.addEventListener("click", sendMessage);

    chatbotInput.addEventListener("keydown", function(event) {
        if (event.key === "Enter") {
            event.preventDefault();
            sendMessage();
        }
    });


    /* =====================================================
       CLEAR CHAT
    ===================================================== */

    function showWelcome() {
        chatbotMessages.innerHTML = `
            <div class="farmxt-chatbot-welcome">
                <div class="farmxt-welcome-avatar">F</div>

                <div class="farmxt-welcome-content">
                    <div class="farmxt-welcome-name">
                        FarmXT Assistant
                    </div>

                    <div class="farmxt-welcome-bubble">
                        Hello! Welcome to FarmXT.
                        What would you like help with?
                    </div>

                    <span class="farmxt-message-time">
                        ${getCurrentTime()}
                    </span>
                </div>
            </div>
        `;
    }

    chatbotClear.addEventListener("click", function() {
        hideTypingIndicator();
        showWelcome();
    });


    /* =====================================================
       IMAGE UPLOAD
    ===================================================== */

    chatbotCamera.addEventListener("click", function() {
        chatbotImageInput.click();
    });

    chatbotImageInput.addEventListener("change", function() {
        const file = this.files && this.files[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            alert("Please select an image file.");
            this.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            alert("Please choose an image smaller than 5 MB.");
            this.value = "";
            return;
        }

        const wrapper = document.createElement("div");
        wrapper.className = "farmxt-user-wrapper";

        const image = document.createElement("img");
        image.className = "farmxt-user-image";
        image.alt = "Uploaded image";

        const time = document.createElement("span");
        time.className = "farmxt-message-time";
        time.textContent = getCurrentTime();

        const reader = new FileReader();

        reader.onload = function(event) {
            image.src = event.target.result;
        };

        reader.onerror = function() {
            alert("Could not open this image. Please try another.");
            wrapper.remove();
        };

        reader.readAsDataURL(file);

        wrapper.append(image, time);
        chatbotMessages.appendChild(wrapper);

        scrollToBottom();
        this.value = "";
    });


    /* =====================================================
       VOICE INPUT
    ===================================================== */

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    let recognition = null;

    if (SpeechRecognition) {
        recognition = new SpeechRecognition();

        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = chatbotLanguage.value;

        recognition.onstart = function() {
            chatbotMic.classList.add("recording");
        };

        recognition.onresult = function(event) {
            const transcript =
                event.results[0][0].transcript;

            chatbotInput.value =
                (chatbotInput.value + " " + transcript).trim();

            chatbotInput.focus();
        };

        recognition.onerror = function() {
            chatbotMic.classList.remove("recording");
        };

        recognition.onend = function() {
            chatbotMic.classList.remove("recording");
        };

        chatbotMic.addEventListener("click", function() {
            recognition.lang = chatbotLanguage.value;

            try {
                recognition.start();
            } catch(error) {
                console.log("Speech recognition is already running.");
            }
        });

    } else {
        chatbotMic.addEventListener("click", function() {
            alert(
                "Voice input is not supported in this browser. " +
                "Please use Google Chrome or Microsoft Edge."
            );
        });
    }


    /* =====================================================
       LANGUAGE SELECTOR
    ===================================================== */

    const placeholders = {
        "en-US": "Type your message...",
        "te-IN": "మీ సందేశాన్ని టైప్ చేయండి...",
        "hi-IN": "अपना संदेश लिखें...",
        "ta-IN": "உங்கள் செய்தியைத் தட்டச்சு செய்யுங்கள்...",
        "kn-IN": "ನಿಮ್ಮ ಸಂದೇಶವನ್ನು ಟೈಪ್ ಮಾಡಿ..."
    };

    chatbotLanguage.addEventListener("change", function() {
        const language = chatbotLanguage.value;

        chatbotInput.placeholder =
            placeholders[language] || placeholders["en-US"];

        if (recognition) {
            recognition.lang = language;
        }
    });

});
