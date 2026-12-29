#---------------------------------------------------------------------------------
# Openworld Engine voor Switch (homebrew): 1 tot 4 spelers, startscherm, steden ophalen
# Nodig: devkitPro met switch-dev, switch-mesa, switch-libdrm_nouveau en switch-curl
# Build: docker run --rm -v "$PWD:/src" -w /src devkitpro/devkita64 make
#---------------------------------------------------------------------------------
.SUFFIXES:

ifeq ($(strip $(DEVKITPRO)),)
$(error "Please set DEVKITPRO in your environment. export DEVKITPRO=<path to>/devkitpro")
endif

TOPDIR ?= $(CURDIR)
include $(DEVKITPRO)/libnx/switch_rules

TARGET		:= nieuwegein
BUILD		:= build
SOURCES		:= source
DATA		:= data
INCLUDES	:= include
# in het programma zitten geen steden (die haalt het startscherm op), behalve bij een eigen keuze (EIGEN=1)
ROMFS		:= $(BUILD)/romfs

APP_TITLE	:= Nieuwegein 3D
APP_AUTHOR	:= Jan Willem Hengeveld
# het bestand VERSIE bepaalt of een toestel dit als update ziet; zie README.md, 'Uitbrengen'
# make EIGEN=1: een versie met een eigen keuze steden; die laat zich niet door de gewone vervangen
APP_VERSION	:= $(strip $(shell cat $(TOPDIR)/VERSIE))
APP_ICON	:= $(TOPDIR)/icon.jpg
ICON		:= $(TOPDIR)/icon.jpg

ARCH		:= -march=armv8-a+crc+crypto -mtune=cortex-a57 -mtp=soft -fPIE

CFLAGS		:= -O3 -ffast-math -Wall -ffunction-sections $(ARCH) $(DEFINES)
CFLAGS		+= $(INCLUDE) -D__SWITCH__ -DVERSIE='"$(APP_VERSION)"' $(if $(EIGEN),-DEIGEN_KEUZE)
CXXFLAGS	:= $(CFLAGS) -fno-rtti -fno-exceptions
ASFLAGS		:= -g $(ARCH)
LDFLAGS		= -specs=$(DEVKITPRO)/libnx/switch.specs -g $(ARCH) -Wl,-Map,$(notdir $*.map)

LIBS		:= -lcurl -lz -lEGL -lGLESv2 -lglapi -ldrm_nouveau -lnx -lm
LIBDIRS		:= $(PORTLIBS) $(LIBNX)

ifneq ($(BUILD),$(notdir $(CURDIR)))

export OUTPUT	:= $(CURDIR)/$(TARGET)
export TOPDIR	:= $(CURDIR)
export VPATH	:= $(foreach dir,$(SOURCES),$(CURDIR)/$(dir))
export DEPSDIR	:= $(CURDIR)/$(BUILD)
export NROFLAGS	:= --icon=$(TOPDIR)/icon.jpg --nacp=$(OUTPUT).nacp --romfsdir=$(TOPDIR)/$(ROMFS)

CFILES		:= $(foreach dir,$(SOURCES),$(notdir $(wildcard $(dir)/*.c)))
export LD	:= $(CXX)
export OFILES	:= $(CFILES:.c=.o)
export INCLUDE	:= $(foreach dir,$(INCLUDES),-I$(CURDIR)/$(dir)) \
				   $(foreach dir,$(LIBDIRS),-I$(dir)/include) \
				   -I$(CURDIR)/$(BUILD)
export LIBPATHS	:= $(foreach dir,$(LIBDIRS),-L$(dir)/lib)

.PHONY: $(BUILD) clean all nsp-kit

all: $(BUILD)

$(BUILD):
	@rm -rf $(ROMFS) && mkdir -p $(ROMFS)
	@cp romfs/spel.json $(ROMFS)/
	$(if $(EIGEN),@cp -r romfs/cities $(ROMFS)/)
	@$(MAKE) --no-print-directory -C $(BUILD) -f $(CURDIR)/Makefile

nsp-kit: all
	@rm -rf $(TOPDIR)/nsp_staging
	@mkdir -p $(TOPDIR)/nsp_staging/exefs $(TOPDIR)/nsp_staging/romfs $(TOPDIR)/nsp_staging/control
	@elf2nso $(OUTPUT).elf $(TOPDIR)/nsp_staging/exefs/main
	@npdmtool $(TOPDIR)/application.json $(TOPDIR)/nsp_staging/exefs/main.npdm
	@cp $(OUTPUT).nacp $(TOPDIR)/nsp_staging/control/control.nacp
	@cp $(TOPDIR)/icon.jpg $(TOPDIR)/nsp_staging/control/icon_AmericanEnglish.dat
	@cp -r $(TOPDIR)/$(ROMFS)/. $(TOPDIR)/nsp_staging/romfs/
	@echo "NSP staging kit ready in $(TOPDIR)/nsp_staging/"

clean:
	@echo clean ...
	@rm -fr $(BUILD) $(TARGET).nro $(TARGET).nacp $(TARGET).elf $(TOPDIR)/nsp_staging

else

$(OUTPUT).nro: $(OUTPUT).elf $(OUTPUT).nacp
$(OUTPUT).elf: $(OFILES)

-include $(DEPENDS)

endif
