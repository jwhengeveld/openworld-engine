#include "invoer.h"
#include <string.h>
#include <switch.h>
#include "wiskunde.h"

static PadState s_pads[MAX_SPELERS];
static uint32_t s_vast[MAX_SPELERS];
static bool s_geraakt = false;
// trillen: hoe hard nu, en de motoren van de controller zoals hij nu wordt vastgehouden
static float s_tril[MAX_SPELERS];
static HidVibrationDeviceHandle s_motor[MAX_SPELERS][2];
static int s_motoren[MAX_SPELERS];
static u32 s_stijl[MAX_SPELERS];

static void motoren(int i, u32 stijl, bool toestel) {
    static const u32 STIJLEN[] = {HidNpadStyleTag_NpadHandheld, HidNpadStyleTag_NpadFullKey, HidNpadStyleTag_NpadJoyDual, HidNpadStyleTag_NpadJoyLeft, HidNpadStyleTag_NpadJoyRight};
    s_stijl[i] = stijl;
    s_motoren[i] = 0;
    for (int n = 0; n < 5; n++) {
        if (!(stijl & STIJLEN[n])) continue;
        const int aantal = n < 3 ? 2 : 1;
        const HidNpadIdType id = toestel && n == 0 ? HidNpadIdType_Handheld : (HidNpadIdType)(HidNpadIdType_No1 + i);
        if (R_SUCCEEDED(hidInitializeVibrationDevices(s_motor[i], aantal, id, (HidNpadStyleTag)STIJLEN[n]))) s_motoren[i] = aantal;
        return;
    }
}
static void tril_stap(int i) {
    if (s_tril[i] < 0.0f || !s_motoren[i]) return;
    const float a = s_tril[i];
    HidVibrationValue v[2];
    for (int m = 0; m < 2; m++) v[m] = (HidVibrationValue){a * 0.8f, 160.0f, a * 0.5f, 320.0f};
    hidSendVibrationValues(s_motor[i], v, s_motoren[i]);
    // in een vijfde tel weg; na de nul hoeft er niets meer verstuurd te worden
    s_tril[i] = a > 0.0f ? clampf(a - 0.085f, 0.0f, 1.0f) : -1.0f;
}
void invoer_tril(int i, float sterk) {
    if (i >= 0 && i < MAX_SPELERS && sterk > s_tril[i]) s_tril[i] = clampf(sterk, 0.0f, 1.0f);
}

void invoer_begin(void) {
    padConfigureInput(MAX_SPELERS, HidNpadStyleSet_NpadStandard | HidNpadStyleTag_NpadJoyLeft | HidNpadStyleTag_NpadJoyRight | HidNpadStyleTag_NpadGc);
    hidSetNpadJoyHoldType(HidNpadJoyHoldType_Horizontal);
    padInitializeDefault(&s_pads[0]);
    for (int i = 1; i < MAX_SPELERS; i++) padInitialize(&s_pads[i], (HidNpadIdType)(HidNpadIdType_No1 + i));
    hidInitializeTouchScreen();
}

typedef struct { u64 van; uint32_t naar; } Paar;
static uint32_t vertaal(u64 b, const Paar* p, int n) {
    uint32_t uit = 0;
    for (int i = 0; i < n; i++) if (b & p[i].van) uit |= p[i].naar;
    return uit;
}
#define VERTAAL(b, t) vertaal(b, t, (int)(sizeof(t) / sizeof(t[0])))

static const Paar GEWOON[] = {
    {HidNpadButton_A, K_A}, {HidNpadButton_B, K_B}, {HidNpadButton_X, K_X}, {HidNpadButton_Y, K_Y},
    {HidNpadButton_Left, K_LINKS}, {HidNpadButton_Right, K_RECHTS}, {HidNpadButton_Up, K_OP}, {HidNpadButton_Down, K_NEER},
    {HidNpadButton_L, K_L}, {HidNpadButton_R, K_R}, {HidNpadButton_ZL, K_ZL}, {HidNpadButton_ZR, K_ZR},
    {HidNpadButton_AnySL, K_SL}, {HidNpadButton_AnySR, K_SR}, {HidNpadButton_Plus, K_PLUS}, {HidNpadButton_Minus, K_MIN},
    {HidNpadButton_StickL, K_LS}, {HidNpadButton_StickR, K_RS},
};
// Het systeem geeft een losse Joy-Con door alsof je hem rechtop houdt; hier draaien we hem een kwartslag.
static const Paar LOS_LINKS[] = {
    {HidNpadButton_Down, K_A}, {HidNpadButton_Left, K_B}, {HidNpadButton_Right, K_X}, {HidNpadButton_Up, K_Y},
    {HidNpadButton_LeftSL, K_SL}, {HidNpadButton_LeftSR, K_SR}, {HidNpadButton_L, K_L}, {HidNpadButton_ZL, K_ZL},
    {HidNpadButton_Minus, K_PLUS},
};
static const Paar LOS_RECHTS[] = {
    {HidNpadButton_X, K_A}, {HidNpadButton_A, K_B}, {HidNpadButton_Y, K_X}, {HidNpadButton_B, K_Y},
    {HidNpadButton_RightSL, K_SL}, {HidNpadButton_RightSR, K_SR}, {HidNpadButton_R, K_R}, {HidNpadButton_ZR, K_ZR},
    {HidNpadButton_Plus, K_PLUS},
};

void invoer_lees(Invoer in[MAX_SPELERS], Raak* raak) {
    for (int i = 0; i < MAX_SPELERS; i++) {
        padUpdate(&s_pads[i]);
        const u64 b = padGetButtons(&s_pads[i]);
        const u32 stijl = padGetStyleSet(&s_pads[i]);
        const bool heel = stijl & (HidNpadStyleTag_NpadFullKey | HidNpadStyleTag_NpadHandheld | HidNpadStyleTag_NpadJoyDual | HidNpadStyleTag_NpadGc);
        Invoer* k = &in[i];
        k->aan = padIsConnected(&s_pads[i]);
        k->los = !heel && (stijl & (HidNpadStyleTag_NpadJoyLeft | HidNpadStyleTag_NpadJoyRight));
        k->kijk = k->gas = k->rem = 0.0f;
        float x, y;
        if (k->los && (stijl & HidNpadStyleTag_NpadJoyLeft)) {
            HidAnalogStickState s = padGetStickPos(&s_pads[i], 0);
            k->vast = VERTAAL(b, LOS_LINKS); x = -s.y; y = s.x;
        } else if (k->los) {
            HidAnalogStickState s = padGetStickPos(&s_pads[i], 1);
            k->vast = VERTAAL(b, LOS_RECHTS); x = s.y; y = -s.x;
        } else {
            HidAnalogStickState s = padGetStickPos(&s_pads[i], 0);
            k->vast = VERTAAL(b, GEWOON); x = s.x; y = s.y;
            const HidAnalogStickState r = padGetStickPos(&s_pads[i], 1);
            float ry = r.y / 32767.0f;
            k->kijk = r.x / 32767.0f;
            stick_zone(&k->kijk, &ry);
            // alleen de GameCube-controller heeft trekkers die voelen hoe ver je ze indrukt
            if (stijl & HidNpadStyleTag_NpadGc) {
                k->rem = clampf((padGetGcTriggerPos(&s_pads[i], 0) / 32767.0f - 0.08f) / 0.8f, 0.0f, 1.0f);
                k->gas = clampf((padGetGcTriggerPos(&s_pads[i], 1) / 32767.0f - 0.08f) / 0.8f, 0.0f, 1.0f);
                k->vast &= ~(uint32_t)(K_ZL | K_ZR);
            }
        }
        k->x = clampf(x / 32767.0f, -1.0f, 1.0f);
        k->y = clampf(y / 32767.0f, -1.0f, 1.0f);
        stick_zone(&k->x, &k->y);
        if (stijl != s_stijl[i]) motoren(i, stijl, i == 0);
        tril_stap(i);
        k->nieuw = k->vast & ~s_vast[i];
        s_vast[i] = k->vast;
    }
    HidTouchScreenState t = {0};
    const bool vast = hidGetTouchScreenStates(&t, 1) && t.count > 0;
    raak->nieuw = vast && !s_geraakt;
    if (vast) { raak->x = (float)t.touches[0].x; raak->y = (float)t.touches[0].y; }
    s_geraakt = vast;
}

bool invoer_koppel(int spelers) {
    HidLaControllerSupportArg arg;
    hidLaCreateControllerSupportArg(&arg);
    arg.hdr.player_count_min = 1;
    arg.hdr.player_count_max = (s8)spelers;
    HidLaControllerSupportResultInfo uit;
    return R_SUCCEEDED(hidLaShowControllerSupport(&uit, &arg));
}
