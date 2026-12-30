#---------------------------------------------------------------------------------
# Openworld voor Switch (homebrew): het startscherm, dat het spel ophaalt, bijhoudt en opent
# Nodig: devkitPro met switch-dev, switch-mesa, switch-libdrm_nouveau, switch-curl en switch-zlib
# Build: docker run --rm -v "$PWD:/src" -w /src devkitpro/devkita64 make
#---------------------------------------------------------------------------------
.SUFFIXES:

ifeq ($(strip $(DEVKITPRO)),)
$(error "Please set DEVKITPRO in your environment. export DEVKITPRO=<path to>/devkitpro")
endif

TOPDIR ?= $(CURDIR)
include $(DEVKITPRO)/libnx/switch_rules

TARGET		:= openworld
BUILD		:= build
SOURCES		:= source
DATA		:= data
INCLUDES	:= include
# alleen de foto van het startscherm (tools/foto.py)
ROMFS		:= romfs

APP_TITLE	:= Openworld
APP_AUTHOR	:= Jan Willem Hengeveld
# het bestand VERSIE bepaalt of een toestel dit als update ziet; zie README.md, 'Uitbrengen'
APP_VERSION	:= $(strip $(shell cat $(TOPDIR)/VERSIE))
APP_ICON	:= $(TOPDIR)/icon.jpg
ICON		:= $(TOPDIR)/icon.jpg

ARCH		:= -march=armv8-a+crc+crypto -mtune=cortex-a57 -mtp=soft -fPIE

CFLAGS		:= -O3 -ffast-math -Wall -ffunction-sections $(ARCH) $(DEFINES)
CFLAGS		+= $(INCLUDE) -D__SWITCH__ -DVERSIE='"$(APP_VERSION)"'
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

.PHONY: $(BUILD) clean all

all: $(BUILD)

$(BUILD):
	@mkdir -p $@
	@$(MAKE) --no-print-directory -C $(BUILD) -f $(CURDIR)/Makefile

clean:
	@echo clean ...
	@rm -fr $(BUILD) $(TARGET).nro $(TARGET).nacp $(TARGET).elf

else

$(OUTPUT).nro: $(OUTPUT).elf $(OUTPUT).nacp
$(OUTPUT).elf: $(OFILES)

-include $(DEPENDS)

endif
